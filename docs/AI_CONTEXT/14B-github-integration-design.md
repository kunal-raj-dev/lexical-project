# ACCESSIFIX — MICRO-STEP 14B
# GITHUB INTEGRATION DESIGN REPORT

**STATUS:** DESIGN COMPLETE — IMPLEMENTATION NOT STARTED

---

## 1. Objective
Design the complete architecture, security boundaries, state transitions, data contracts, and API endpoints for integrating AccessiFix with GitHub. This design enables pushing verified accessibility patches to GitHub repositories as automated Pull Requests without modifying any existing backend remediation logic or compromising security.

## 2. Current GitHub Capabilities
- **Public Git HTTPS Cloning**: `RepositoryAcquirer` (`engine/repository/acquirer.py`) clones public Git URLs over HTTPS and checks out requested commit SHAs (**PROVEN**).
- **GitHub API / PR Automation**: REST/GraphQL API integration, OAuth, PAT, branch creation, commit pushing, and PR opening are **NOT IMPLEMENTED**.

## 3. Existing Repository Acquisition Boundary
The existing `RepositoryAcquirer` abstraction will be preserved. Public repository analysis will continue using unauthenticated HTTPS Git cloning. The GitHub Integration service builds *on top of* `RepositoryAcquirer` rather than replacing it.

## 4. GitHub Integration Goals
- Allow developers to analyze public repositories without authenticating.
- Allow authenticated developers to analyze private repositories and automatically open Pull Requests for verified patches.
- Maintain absolute separation between verification authority (AccessiFix Sandbox) and publication channel (GitHub API).

## 5. Public Repository Mode (Mode A)
Unauthenticated developer passes public repository URL + commit SHA -> `RepositoryAcquirer` clones repo -> AccessiFix executes remediation -> displays `RemediationReport` in `/app` workspace. No GitHub credentials required.

## 6. Connected GitHub Mode (Mode B)
Developer authenticates via GitHub OAuth -> AccessiFix stores encrypted server session token -> developer runs remediation -> when `status == "VERIFIED"`, developer clicks "Create Pull Request" -> AccessiFix creates remote branch `accessifix/fix-...`, commits verified diff, and opens GitHub PR.

## 7. Authentication Options
- **Option A (GitHub OAuth App)**: Standard user OAuth flow (`repo` scope). Easy implementation for hackathon MVP.
- **Option B (GitHub App)**: Fine-grained repository permissions, bot installation identity, granular webhooks. Best for production enterprise.
- **Option C (Personal Access Token - PAT)**: User manually pastes PAT. Simple, but higher security risk if pasted into UI.
- **Option D (Device Flow / PKCE)**: Useful for CLI tools.

## 8. Recommended Authentication Architecture
**Server-Side GitHub OAuth App (Hackathon MVP) transitioning to GitHub App (Production)**.
For the upcoming implementation, we will use a server-side OAuth App flow. The browser initiates OAuth, FastAPI handles the callback, and the resulting access token is encrypted in the server token vault.

## 9. Credential Security Model
- Tokens encrypted using AES-256-GCM server-side.
- Session-bound token retrieval.
- Browser/React frontend NEVER receives raw GitHub secrets, App private keys, or access tokens.
- Automatic token redaction in all logging and error handlers.

## 10. Least Privilege Permissions
AccessiFix requests only:
- `contents: write` (to create branches and push commits containing verified patches).
- `pull_requests: write` (to open PRs).
- `metadata: read` (to inspect default branches).

## 11. Repository Identity Model
```typescript
interface GitHubRepositoryIdentity {
  provider: 'github';
  owner: string;
  repo: string;
  fullName: string;
  cloneUrl: string;
  defaultBranch: string;
  isPrivate: boolean;
}
```

## 12. Branch Model
- **Branch Naming**: `accessifix/fix-<rule-id>-<remediation-id-short>` (e.g. `accessifix/fix-image-alt-a7d9f3`).
- **Base Branch**: Target repository default branch (e.g. `main`).
- **Collision Handling**: Append unix timestamp suffix if branch already exists.

## 13. Commit Model
- **Commit Message**:
  ```text
  fix(a11y): resolve accessibility rule violation 'image-alt'

  - Target File: src/components/ProductCard.tsx
  - Remediation ID: rem-9f8a2c1b
  - Verified Base SHA: 7fd1a60b01f91b314f59955a4e4d4e80d8edf11d
  - Verification Engine: AccessiFix Sandbox (Playwright + Axe-Core)
  ```

## 14. Pull Request Model
- **Title**: `fix(a11y): resolve 'image-alt' violation in ProductCard.tsx`
- **Body Summary**: Includes Rule ID, target selector, base SHA, sandbox status (`VERIFIED`), deterministic validation checklist, and before/after runtime verification proof. Secrets and absolute server paths are strictly excluded.

## 15. Verified Patch Publication Boundary
Publication is strictly gated. The GitHub service checks `report.final_status == "VERIFIED"`. If status is `FAILED` or `NOT_VERIFIED`, publication is blocked.

## 16. Commit SHA Integrity Model
Before pushing, the service queries GitHub API for the target branch HEAD. If the remote HEAD commit SHA does not match `verified_base_commit_sha`, publication halts with `BASE_COMMIT_STALE`.

## 17. Stale Repository Handling
If the target branch has advanced or conflict occurs, AccessiFix refuses to force-push. It alerts the developer: *"Target repository has updated since verification. Please re-run remediation on the latest commit."*

## 18. Idempotency Strategy
The system tracks `remediation_id`. If `publish` is called multiple times for the same remediation ID, the API returns the existing PR URL rather than creating duplicate PRs.

## 19. Failure States
`GITHUB_NOT_CONNECTED`, `GITHUB_ACCESS_DENIED`, `REPOSITORY_NOT_FOUND`, `BASE_COMMIT_STALE`, `BRANCH_CREATION_FAILED`, `COMMIT_FAILED`, `PUSH_FAILED`, `PULL_REQUEST_FAILED`, `PULL_REQUEST_CREATED`.

## 20. API Contract
- `GET /api/v1/github/status`
- `GET /api/v1/github/authorize`
- `GET /api/v1/github/callback`
- `GET /api/v1/github/repositories`
- `POST /api/v1/github/remediations/{remediation_id}/publish`

## 21. Frontend UX Flow
In `/app` workspace:
1. User runs remediation.
2. Report Viewer renders status `VERIFIED`.
3. Action card appears: **"Open Pull Request on GitHub"**.
4. Clicking button sends `POST` request to `/publish` endpoint.
5. UI displays success badge with direct link to GitHub PR (`https://github.com/org/repo/pull/142`).

## 22. GitHub Integration Module Boundary
Module location: `accessifix-engine/engine/github/`.
Contains `service.py`, `client.py`, `models.py`, and `vault.py`.

## 23. Data Ownership
- `GitHubIdentity` and `GitHubToken` owned by `engine/github/vault.py`.
- `RemediationReport` owned by `engine/models/report.py`.
- `GitHubPublication` maps `remediation_id` to `pr_url`.

## 24. Secret Boundaries
GitHub tokens MUST NEVER appear in:
- `RemediationReport` JSON
- LLM prompts
- Source Intelligence requests
- Log output
- Browser `localStorage` / `sessionStorage`

## 25. LLM Boundary
LLMs only see code snippets and finding evidence. LLMs are NEVER given GitHub API credentials or repository management access.

## 26. Threat Model

| Threat | Impact | Mitigation |
| --- | --- | --- |
| Stolen GitHub Token | Unauthorized repository access | AES-256-GCM server vault, HTTP-only session cookies |
| Prompt Injection | Malicious code generation | Deterministic validator AST check + Sandbox re-scan |
| Stale Commit Push | Merge conflict or broken build | Mandatory SHA integrity check before branch push |
| Double PR Click | Duplicate PR clutter | Idempotent `remediation_id` lookup |

## 27. State Machine

```text
DISCONNECTED -> CONNECTED -> REMEDIATION_RUNNING -> VERIFIED -> CHECKING_SHA_INTEGRITY -> CREATING_BRANCH -> CREATING_COMMIT -> PUSHING_REMOTE -> PULL_REQUEST_CREATED
```

## 28. Proposed Architecture Diagram
*(See `docs/architecture/github-integration.md`)*

## 29. Hackathon MVP Recommendation
Implement **GitHub OAuth App authentication + Branch Creation + Commit + Pull Request Opening** for public and user-permissioned repositories. Exclude complex enterprise features like GitHub App webhook listeners or automatic multi-repo scanning for now.

## 30. Future Extensions
- Enterprise GitHub App installation support.
- Automatic PR status comment updates on re-scans.
- Webhook triggers for continuous integration (CI) remediation.

## 31. Implementation Sequence
- **Micro-Step 14B**: GitHub Integration Architecture Design (THIS STEP - COMPLETE)
- **Micro-Step 14C**: GitHub API Client & Token Vault (`engine/github/`)
- **Micro-Step 14D**: GitHub OAuth Endpoints & Authentication Flow
- **Micro-Step 14E**: Branch, Commit & Pull Request Publishing Pipeline
- **Micro-Step 14F**: React Workspace UI "Open PR" Button & Flow
- **Micro-Step 14G**: Real GitHub Integration E2E Verification

## 32. Proven
- Public HTTPS Git repository acquisition & SHA verification.
- Evidence report contract & sandbox verification engine.
- React frontend dashboard & landing page router.

## 33. Designed but Unimplemented
- `engine/github/` Python module & API routes.
- GitHub OAuth token vault.
- Branch creation, commit pushing, and Pull Request opening.

## 34. Unproven
- Real E2E execution of automatic PR creation against a live GitHub repository.

## 35. Known Risks
- OAuth callback configuration requirements during hackathon deployment.
- GitHub API rate limits for unauthenticated requests.

## 36. Exactly ONE Recommended Next Micro-Step
**Micro-Step 14C — GitHub API Client & Token Vault**: Implement the Python `engine/github/` module containing `client.py` (httpx-based GitHub REST client) and `vault.py` (AES-256-GCM token vault) with full unit test coverage, without modifying any orchestrator logic or frontend components.
