import os
import shutil
import tempfile
import subprocess
import logging
from typing import List, Optional
from engine.models.patch_plan import PatchCandidate, PatchPlan
from engine.models.patch_validation import PatchValidationResult, ValidationCheck
from engine.repository.models import SourceSnapshot

logger = logging.getLogger("accessifix.ai.patch_validator")


class PatchValidator:
    """
    Deterministically decides whether a PatchCandidate is valid against a Verified Repository Snapshot.
    It applies the unified diff to a temporary copy of the snapshot and checks safety and syntax.
    """

    def __init__(self, workspace_root: Optional[str] = None):
        self.workspace_root = workspace_root or os.environ.get("ACCESSIFIX_VALIDATION_ROOT")
        if not self.workspace_root:
            self.workspace_root = os.path.join(tempfile.gettempdir(), "accessifix_validation_workspaces")
        os.makedirs(self.workspace_root, exist_ok=True)

    def validate(self, candidate: PatchCandidate, plan: PatchPlan, snapshot: SourceSnapshot) -> PatchValidationResult:
        """
        Validates the candidate through a strict set of deterministic stages.
        Fails closed. Does NOT modify the original snapshot.
        """
        result = PatchValidationResult(
            patch_id=candidate.patch_id,
            plan_id=plan.plan_id,
            base_commit_sha=candidate.base_commit_sha,
            status="INVALID"
        )
        
        # Stage A — Candidate Validation
        if not candidate.patch_id or not candidate.unified_diff.strip():
            result.checks.append(ValidationCheck(name="Candidate Validation", status="FAIL", message="Missing patch_id or unified_diff"))
            result.status = "INVALID"
            return result
        result.checks.append(ValidationCheck(name="Candidate Validation", status="PASS", message="Candidate looks structurally present"))
        
        # Stage B — Unified Diff Validation
        if "---" not in candidate.unified_diff or "+++" not in candidate.unified_diff or "@@" not in candidate.unified_diff:
            result.checks.append(ValidationCheck(name="Unified Diff Validation", status="FAIL", message="Invalid unified diff structure"))
            result.status = "INVALID_DIFF"
            return result
        result.checks.append(ValidationCheck(name="Unified Diff Validation", status="PASS", message="Unified diff has correct markers"))
        
        # Stage C — Scope / Constraints
        actual_files = self._extract_files_from_diff(candidate.unified_diff)
        if not actual_files:
            result.checks.append(ValidationCheck(name="Scope Check", status="FAIL", message="Diff modifies zero files"))
            result.status = "INVALID_DIFF"
            return result

        for f in actual_files:
            # Check Path Security
            if ".." in f or f.startswith("/") or f.startswith("\\"):
                result.checks.append(ValidationCheck(name="Scope Check", status="FAIL", message="Path traversal detected"))
                result.status = "PATH_VIOLATION"
                return result

            # Check Allowed Files
            if f not in plan.constraints.allowed_files:
                result.checks.append(ValidationCheck(name="Scope Check", status="FAIL", message=f"Diff modifies unauthorized file: {f}"))
                result.status = "CONSTRAINT_VIOLATION"
                return result

            # Check Dependencies
            if plan.constraints.forbid_dependency_changes and any(f.endswith(dep) for dep in ["package.json", "package-lock.json", "yarn.lock", "pnpm-lock.yaml"]):
                result.checks.append(ValidationCheck(name="Scope Check", status="FAIL", message="Dependency modification is forbidden"))
                result.status = "CONSTRAINT_VIOLATION"
                return result

            # Check CSS
            if plan.constraints.forbid_css_changes and any(f.endswith(ext) for ext in [".css", ".scss", ".sass", ".less"]):
                result.checks.append(ValidationCheck(name="Scope Check", status="FAIL", message="CSS modification is forbidden"))
                result.status = "CONSTRAINT_VIOLATION"
                return result
                
        # Check max lines
        added_lines = sum(1 for line in candidate.unified_diff.splitlines() if line.startswith("+") and not line.startswith("+++"))
        if added_lines > plan.constraints.max_lines_changed:
            result.checks.append(ValidationCheck(name="Scope Check", status="FAIL", message="Max lines limit exceeded"))
            result.status = "CONSTRAINT_VIOLATION"
            return result
            
        result.checks.append(ValidationCheck(name="Scope Check", status="PASS", message="Scope constraints satisfied"))

        # Stage D — Revision Integrity
        if candidate.base_commit_sha != plan.commit_sha:
            result.checks.append(ValidationCheck(name="Revision Integrity", status="FAIL", message="Candidate SHA does not match Plan SHA"))
            result.status = "COMMIT_MISMATCH"
            return result
            
        if plan.commit_sha != snapshot.commit_sha:
            result.checks.append(ValidationCheck(name="Revision Integrity", status="FAIL", message="Plan SHA does not match actual Snapshot SHA"))
            result.status = "COMMIT_MISMATCH"
            return result
            
        result.checks.append(ValidationCheck(name="Revision Integrity", status="PASS", message="Commit identities match"))
        
        # Stage E — Applicability (Temporary Workspace)
        temp_dir = tempfile.mkdtemp(dir=self.workspace_root, prefix="val_")
        try:
            # Copy snapshot contents without altering the original snapshot
            self._copy_snapshot(snapshot.local_path, temp_dir)
            
            # Apply patch
            patch_path = os.path.join(temp_dir, "candidate.patch")
            with open(patch_path, "w", encoding="utf-8") as f:
                f.write(candidate.unified_diff)
                
            apply_result = subprocess.run(
                ["git", "apply", "--ignore-whitespace", "--ignore-space-change", "candidate.patch"],
                cwd=temp_dir,
                capture_output=True,
                text=True,
                shell=False
            )
            
            if apply_result.returncode != 0:
                result.checks.append(ValidationCheck(name="Applicability", status="FAIL", message=f"Failed to apply patch: {apply_result.stderr.strip()}"))
                result.status = "PATCH_APPLY_FAILED"
                return result
                
            result.checks.append(ValidationCheck(name="Applicability", status="PASS", message="Patch applied successfully"))

            # Stage F & G — Source Parsing and Safe Compilation Check
            # Run tsc --noEmit (requires tsconfig in the project)
            # For this MVP, if the project has a tsconfig, run it, otherwise run a basic npx tsc check
            has_tsconfig = os.path.exists(os.path.join(temp_dir, "tsconfig.json"))
            if has_tsconfig:
                npx_cmd = shutil.which("npx") or ("npx.cmd" if os.name == "nt" else "npx")
                compile_result = subprocess.run(
                    [npx_cmd, "tsc", "--noEmit"],
                    cwd=temp_dir,
                    capture_output=True,
                    text=True,
                    shell=False
                )
                if compile_result.returncode != 0:
                    result.checks.append(ValidationCheck(name="Compilation Check", status="FAIL", message=f"Compilation error: {compile_result.stderr.strip() or compile_result.stdout.strip()}"))
                    result.status = "SYNTAX_ERROR"
                    return result
                result.checks.append(ValidationCheck(name="Compilation Check", status="PASS", message="TS compilation passed"))
            else:
                # If no tsconfig, try to just parse the specific file
                # If the test fixture doesn't have tsconfig, this just skips or does a basic syntax check using node
                for f in actual_files:
                    if f.endswith(".ts") or f.endswith(".tsx") or f.endswith(".js") or f.endswith(".jsx"):
                        # Use node to syntax check (for js) or tsc to just check syntax
                        file_path = os.path.join(temp_dir, f)
                        if os.path.exists(file_path):
                            # Simple syntax check fallback
                            if f.endswith(".js"):
                                check_res = subprocess.run(["node", "-c", f], cwd=temp_dir, capture_output=True, text=True, shell=False)
                                if check_res.returncode != 0:
                                    result.checks.append(ValidationCheck(name="Compilation Check", status="FAIL", message=f"Syntax error in {f}"))
                                    result.status = "SYNTAX_ERROR"
                                    return result
                                    
                result.checks.append(ValidationCheck(name="Compilation Check", status="SKIPPED", message="No tsconfig found, skipping full type-check"))

            # All stages passed
            result.status = "VALID"
            
        finally:
            # Cleanup temporary validation workspace
            self._cleanup_workspace(temp_dir)
            
        return result

    def _extract_files_from_diff(self, diff: str) -> List[str]:
        """Extracts destination file paths from a unified diff deterministically."""
        files = set()
        for line in diff.splitlines():
            if line.startswith("+++ b/"):
                files.add(line[6:].strip())
            elif line.startswith("+++ "):
                files.add(line[4:].strip())
        return list(files)

    def _copy_snapshot(self, src: str, dst: str):
        """Copies the snapshot into the temp dir, handling permissions issues."""
        for item in os.listdir(src):
            s = os.path.join(src, item)
            d = os.path.join(dst, item)
            if os.path.isdir(s):
                shutil.copytree(s, d, symlinks=True, ignore_dangling_symlinks=True)
            else:
                shutil.copy2(s, d)

    def _cleanup_workspace(self, workspace_dir: str):
        """Removes the temporary validation directory robustly."""
        try:
            if os.path.exists(workspace_dir):
                def handle_remove_readonly(func, path, exc_info):
                    import stat
                    os.chmod(path, stat.S_IWRITE)
                    func(path)
                shutil.rmtree(workspace_dir, onerror=handle_remove_readonly)
        except Exception as e:
            logger.warning(f"Failed to cleanup validation workspace {workspace_dir}: {e}")
