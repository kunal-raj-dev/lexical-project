import os
import shutil
import tempfile
import subprocess
import logging
import socket
import time
import urllib.request
import psutil
from typing import Optional, List

from engine.models.patch_plan import PatchCandidate
from engine.models.patch_validation import PatchValidationResult
from engine.models.sandbox_verification import SandboxVerificationResult, FindingIdentity
from engine.repository.models import SourceSnapshot
from engine.scanner.axe_scanner import AxeScanner

logger = logging.getLogger("accessifix.sandbox.executor")

def get_free_port() -> int:
    with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as s:
        s.bind(('127.0.0.1', 0))
        return s.getsockname()[1]

class SandboxExecutor:
    def __init__(self, workspace_root: Optional[str] = None):
        self.workspace_root = workspace_root or os.environ.get("ACCESSIFIX_SANDBOX_ROOT")
        if not self.workspace_root:
            self.workspace_root = os.path.join(tempfile.gettempdir(), "accessifix_sandbox_workspaces")
        os.makedirs(self.workspace_root, exist_ok=True)
        self.axe_scanner = AxeScanner()

    async def execute_and_verify(
        self,
        candidate: PatchCandidate,
        validation_result: PatchValidationResult,
        snapshot: SourceSnapshot,
        baseline_finding: FindingIdentity
    ) -> SandboxVerificationResult:
        
        result = SandboxVerificationResult(
            status="NOT_VERIFIED",
            patch_id=candidate.patch_id,
            plan_id=candidate.plan_id,
            target_rule=baseline_finding.rule_id,
            baseline_finding=baseline_finding,
            verification_reason="Initialization"
        )
        
        # 9. Apply only validated patches
        if candidate.status != "GENERATED" or validation_result.status != "VALID":
            result.verification_reason = f"Candidate rejected by validator: {validation_result.status}"
            return result
            
        temp_dir = tempfile.mkdtemp(dir=self.workspace_root, prefix="sandbox_")
        process = None
        
        try:
            # Create isolated execution workspace
            self._copy_snapshot(snapshot.local_path, temp_dir)
            
            # Apply patch
            patch_path = os.path.join(temp_dir, "sandbox.patch")
            with open(patch_path, "w", encoding="utf-8") as f:
                f.write(candidate.unified_diff)
                
            apply_res = subprocess.run(
                ["git", "apply", "--ignore-whitespace", "--ignore-space-change", "sandbox.patch"],
                cwd=temp_dir, capture_output=True, text=True, shell=False
            )
            
            if apply_res.returncode != 0:
                # Should not happen if validation passed, but defense-in-depth
                result.verification_reason = f"Sandbox apply failed: {apply_res.stderr.strip()}"
                return result

            # Application Startup Strategy for MVP (React/Vite)
            port = get_free_port()
            
            # Use npx vite for the controlled fixture
            npx_cmd = shutil.which("npx") or ("npx.cmd" if os.name == "nt" else "npx")
            
            logger.info(f"Starting sandbox application on port {port}")
            start_time = time.time()
            
            # We don't run npm install here. We expect node_modules to be in the verified snapshot for MVP.
            process = subprocess.Popen(
                [npx_cmd, "vite", "--host", "127.0.0.1", "--port", str(port), "--strictPort"],
                cwd=temp_dir,
                stdout=subprocess.PIPE,
                stderr=subprocess.STDOUT,
                text=True,
                shell=False
            )
            
            # Wait for readiness
            is_ready = False
            for _ in range(150): # 15 seconds
                time.sleep(0.1)
                
                # Check if process exited early
                if process.poll() is not None:
                    result.status = "SANDBOX_PROCESS_EXITED"
                    result.verification_reason = f"Process exited with code {process.returncode}"
                    return result
                
                try:
                    with urllib.request.urlopen(f"http://127.0.0.1:{port}/", timeout=1) as response:
                        if response.status == 200:
                            is_ready = True
                            break
                except Exception:
                    pass
                    
            if not is_ready:
                result.status = "SANDBOX_TIMEOUT"
                result.verification_reason = "Application failed to become HTTP reachable within timeout"
                return result
                
            # Scan with Playwright + Axe
            app_url = f"http://127.0.0.1:{port}/"
            result.application_url = app_url
            result.execution_metadata["startup_duration"] = time.time() - start_time
            result.execution_metadata["port"] = port
            
            scan_start = time.time()
            try:
                after_findings = await self.axe_scanner.scan_url(app_url)
            except Exception as e:
                result.status = "SCAN_FAILED"
                result.verification_reason = f"Scanner threw an exception: {e}"
                return result
                
            result.execution_metadata["scan_duration"] = time.time() - scan_start
            
            # Verification Logic
            target_resolved = True
            for f in after_findings:
                if f.rule_id == baseline_finding.rule_id:
                    # Check selectors overlap
                    if any(sel in baseline_finding.selectors for sel in f.selectors):
                        target_resolved = False
                        result.after_finding = FindingIdentity(rule_id=f.rule_id, selectors=f.selectors)
                        break
                        
            if target_resolved:
                result.status = "VERIFIED"
                result.verification_reason = f"Target violation {baseline_finding.rule_id} no longer exists at the expected selectors."
            else:
                result.status = "NOT_VERIFIED"
                result.verification_reason = f"Target violation {baseline_finding.rule_id} still present at selectors."
                
            return result
            
        finally:
            if process:
                try:
                    # Terminate process and children
                    parent = psutil.Process(process.pid)
                    for child in parent.children(recursive=True):
                        child.terminate()
                    parent.terminate()
                    parent.wait(timeout=3)
                except psutil.NoSuchProcess:
                    pass
                except psutil.TimeoutExpired:
                    # Force kill
                    try:
                        for child in parent.children(recursive=True):
                            child.kill()
                        parent.kill()
                    except psutil.NoSuchProcess:
                        pass
                except Exception as e:
                    logger.warning(f"Error terminating sandbox process: {e}")
                    
            self._cleanup_workspace(temp_dir)


    def _copy_snapshot(self, src: str, dst: str):
        for item in os.listdir(src):
            s = os.path.join(src, item)
            d = os.path.join(dst, item)
            if os.path.isdir(s):
                shutil.copytree(s, d, symlinks=True, ignore_dangling_symlinks=True)
            else:
                shutil.copy2(s, d)

    def _cleanup_workspace(self, workspace_dir: str):
        try:
            if os.path.exists(workspace_dir):
                def handle_remove_readonly(func, path, exc_info):
                    import stat
                    os.chmod(path, stat.S_IWRITE)
                    func(path)
                shutil.rmtree(workspace_dir, onerror=handle_remove_readonly)
        except Exception as e:
            logger.warning(f"Failed to cleanup sandbox workspace {workspace_dir}: {e}")
