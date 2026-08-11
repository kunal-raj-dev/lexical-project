# MICRO-STEP 8: Deterministic Patch Validation

## 1. Task
Prove that an AI-generated `PatchCandidate` can be deterministically validated against a verified repository snapshot without executing arbitrary code, modifying the original repository, or trusting LLM assumptions, stopping the pipeline safely before any patch is accepted for execution.

## 2. Starting State
Before this step, the pipeline ended at `PatchCandidate` generation (`Micro-Step 7`). There was no mechanism to determine if the generated unified diff was syntactically valid, safe, or applicable to the true source code. 

## 3. Validator Architecture
A `PatchValidator` was implemented to ingest a `PatchCandidate`, `PatchPlan`, and `SourceSnapshot`. It strictly isolates validation into a temporary workspace, preventing modification of the original snapshot. It executes a pipeline of deterministic checks spanning diff structure, scope, constraint limits, commit identity, patch application, and compilation syntax.

## 4. Validation Stages
- **A. Candidate Validation**: Ensures core models and diff exist.
- **B. Unified Diff Validation**: Verifies the structure of the unified diff.
- **C. Scope / Constraints**: Independently extracts changed files, compares them against `PatchPlan.allowed_files`, enforces line change limits, checks for path traversal, and enforces boolean bans against modifying CSS or dependencies (`package.json`, locks).
- **D. Revision Integrity**: Verifies that `PatchCandidate.base_commit_sha == PatchPlan.commit_sha == SourceSnapshot.commit_sha`.
- **E. Applicability**: Copies the exact snapshot into a temporary directory and safely invokes `git apply`.
- **F & G. Source Parsing & Compilation**: Identifies if a `tsconfig.json` exists in the temporary workspace. If so, safely executes `npx tsc --noEmit` as a deterministic syntax/type check. If not, falls back to basic syntax checks for individual JavaScript files using `node -c`.

## 5. Validation Result Model
The `PatchValidationResult` model was implemented with explicit enum statuses: `VALID`, `INVALID`, `INVALID_DIFF`, `CONSTRAINT_VIOLATION`, `COMMIT_MISMATCH`, `PATCH_APPLY_FAILED`, `SYNTAX_ERROR`, `COMPILE_ERROR`, `PATH_VIOLATION`. It includes a list of `ValidationCheck` objects containing the result of each discrete stage.

## 6. Diff Parsing
Diffs are parsed deterministically by scanning for `+++ b/` and `+++ ` markers to identify modified file targets, completely ignoring the untrusted `PatchCandidate.files_changed` property emitted by the LLM. Line additions are calculated by counting `+` lines ignoring headers.

## 7. Scope Enforcement
Files extracted from the diff are verified against the `PatchPlan.constraints.allowed_files` array. If any unauthorized file appears, the validation immediately returns `CONSTRAINT_VIOLATION`.

## 8. Commit Verification
The exact commit SHA is checked against three locations: The PatchCandidate (what the LLM was given), the PatchPlan (the orchestrator's intent), and the actual `SourceSnapshot.commit_sha` (the verified checkout). A mismatch fails closed.

## 9. Temporary Workspace
A secure isolation boundary is maintained using `tempfile.mkdtemp` to create a `val_` prefixed directory. The original snapshot is recursively copied here. The `PatchValidator` employs a robust `try/finally` block with a specialized cleanup function to ensure the workspace is wiped even if compilation hangs or throws exceptions.

## 10. Source Parsing
Using the existing TypeScript ecosystem, `tsc --noEmit` was elected as the parser. 

## 11. Compilation
We tested invoking `npx tsc --noEmit` on a temporary typescript environment containing an intentionally malformed TSX component outputted by the LLM. The test correctly captured the compiler failure and rejected the patch with `SYNTAX_ERROR`.

## 12. Security
- **Path Traversal Protection**: Validation rejects any diff file paths containing `..`, absolute markers (`/`), or Windows backslashes (`\`).
- **Subprocess Safety**: All `subprocess.run` calls pass distinct array arguments. `shell=False` is enforced. No untrusted data is interpolated into strings.
- **Source Snapshot Protection**: The original `SourceSnapshot` directory is strictly read-only during validation.
- **No Arbitrary Repository Script Execution**: The validator explicitly runs `tsc --noEmit` rather than `npm run build` or `npm install` to prevent executing potentially malicious `postinstall` or `build` lifecycle scripts located in the cloned repository.
- **Cleanup Guarantees**: Robust `try/finally` block handles read-only Windows attributes during directory cleanup.

## 13. Tests
- Valid patch: `PASS`
- Malformed unified diff: `PASS`
- Patch does not apply: `PASS`
- Wrong commit SHA: `PASS`
- Unauthorized file: `PASS`
- Path traversal: `PASS`
- package.json modification: `PASS`
- CSS modification: `PASS`
- Invalid TSX syntax: `PASS`
- Original repository unchanged: `PASS`

## 14. Real LLM Test
State: `NOT RUN`
Explanation: Not requested/necessary for this deterministic boundary step. The LLM integration was isolated to Micro-Step 7.

## 15. Files Changed
- `accessifix-engine/engine/models/patch_validation.py` (NEW)
- `accessifix-engine/engine/ai/patch_validator.py` (NEW)
- `accessifix-engine/tests/unit/test_patch_validator.py` (NEW)
- `docs/architecture/patch-pipeline.md`
- `docs/AI_CONTEXT/CURRENT_STATE.md`

## 16. Files Intentionally Not Changed
- Source Intelligence Service
- Repository Acquirer
- AI Patch Generator
- `DOMPatcher` and `SandboxSimulator` (Legacy remains)
- Playwright/Axe orchestration

## 17. Proven vs Unproven
**PROVEN**:
- Deterministic extraction of diff metadata.
- Secure temporary workspace patch application.
- Safe AST syntax checking via `tsc --noEmit`.
- Fails-closed security constraint pipeline.

**UNPROVEN**:
- Applying and executing the patch in the Sandbox.
- Serving the patched repository over HTTP.
- Running Axe against the patched instance.

## 18. Known Limitations
- **API-change enforcement**: Deterministically enforcing "no API changes" requires sophisticated cross-file AST comparison which is computationally expensive. It is partially enforced by bounding the allowed files and line modifications.
- **Compilation limits**: The `tsc --noEmit` check works wonderfully for static TSX syntax, but if a repository requires complex module resolution (like Next.js aliases), the pure TS check might fail.

## 19. Current Architecture
```text
Verified Source Mapping
        ↓
PatchPlan
        ↓
PatchGenerationRequest
        ↓
AI Patch Generator
        ↓
PatchCandidate
        ↓
Deterministic Patch Validator
        ↓
PatchValidationResult
        ↓
Future Sandbox
```

## 20. Next Micro-Step
**RECOMMENDED NEXT MICRO-STEP**: Implement **Sandbox Execution & Re-Scanning**, orchestrating a secure build-and-serve of the temporarily patched repository and pointing Playwright + Axe at the local dev server to prove the accessibility violation was successfully remediated.
