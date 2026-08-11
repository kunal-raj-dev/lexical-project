# ADR-002: GitHub Integration Architecture & Publication Authority Boundary

## Status
Accepted (Design Phase)

## Context
AccessiFix requires the ability to publish verified accessibility patches to GitHub repositories as automated Pull Requests. We need to decide how GitHub integration connects to the existing AccessiFix master engine (`accessifix-engine`), how tokens are secured, and which component holds the authority to declare fixes verified.

## Decision

1. **Publication Authority Boundary**:
   - The GitHub integration layer is strictly a **Publication Channel**.
   - It cannot perform remediation analysis, patch generation, syntax validation, or sandbox re-scanning.
   - It ONLY accepts patches whose `RemediationReport.final_status` is `VERIFIED`.
   - Verification authority remains 100% within `MasterOrchestrator` and `SandboxExecutor`.

2. **Authentication Architecture**:
   - We choose **Server-Side GitHub OAuth App / App Tokens** with token vaulting.
   - Credentials (OAuth tokens / PATs) are encrypted server-side using AES-256-GCM.
   - React frontend NEVER receives raw secrets, tokens, or private keys.
   - Unauthenticated users can analyze public repositories using Mode A (Public HTTPS Git clone). Connected accounts (Mode B) are only required for pushing branches and opening PRs.

3. **Module Placement**:
   - GitHub integration will be implemented in `accessifix-engine/engine/github/` inside the master Python backend.
   - We avoid adding a separate microservice to minimize operational complexity.

4. **SHA Integrity Enforcement**:
   - The publisher verifies that `verified_base_commit_sha` matches the target branch HEAD before branch creation. If the branch has advanced, publication is halted with `BASE_COMMIT_STALE`.

5. **Idempotency**:
   - `remediation_id` is tracked. Re-submitting a publication request for the same remediation ID returns the existing PR URL rather than creating duplicate PRs.

## Consequences
- **Positive**: High security (no client-side tokens, strict least privilege permissions `contents:write` and `pull_requests:write`).
- **Positive**: Zero risk of unverified code reaching GitHub.
- **Positive**: Simple operational footprint (keeps backend logic inside FastAPI engine).
- **Limitations**: Private repository analysis requires user authentication (Mode B). Synchronous PR creation requires GitHub API connectivity.
