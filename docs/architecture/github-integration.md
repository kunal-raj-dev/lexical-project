# AccessiFix — GitHub Integration Architecture

## 1. Overview
This document specifies the architectural design, security boundaries, state machine, data models, and API contracts for integrating AccessiFix with GitHub.

The GitHub integration layer acts strictly as a **Publication and Delivery Channel**. It does not perform remediation analysis, AI patch generation, or verification. Those responsibilities remain strictly within the Master Orchestrator, Deterministic Validator, and Sandbox Executor.

---

## 2. Core Product & Authority Principle

```text
                  ACCESSIFIX ENGINE AUTHORITY CHAIN
                                │
                        AIPatchGenerator
                                │ (proposes candidate patch)
                                ▼
                         PatchValidator
                                │ (validates syntax & bounds)
                                ▼
                        SandboxExecutor
                                │ (executes trial in workspace)
                                ▼
                       Playwright + Axe-Core
                                │ (re-scans for violations)
                                ▼
                       MasterOrchestrator
                                │ (determines status == VERIFIED)
                                ▼
                 ===============================
                 PUBLICATION BOUNDARY GATEKEEPER
                 ===============================
                                │ (verifies status & base SHA match)
                                ▼
                   GitHub Integration Layer
                                │ (publishes patch)
                                ▼
                    GitHub PR Created (#142)
```

**Key Principle**: AccessiFix only publishes patches that have achieved `final_status == "VERIFIED"`. GitHub is NEVER allowed to declare verification status.

---

## 3. GitHub Modes

### Mode A: Public Repository (Unauthenticated Analysis)
- **Input**: Public HTTPS Git URL (e.g. `https://github.com/org/repo.git`) and commit SHA.
- **Acquisition**: Handled by existing `RepositoryAcquirer` via `git clone --depth 1` and `git checkout <sha>`.
- **Authentication**: None required for scanning, source mapping, patching, or sandbox verification.
- **Export**: Generates unified diff and RemediationReport JSON for manual download/copy.

### Mode B: Connected GitHub Account (Authenticated PR Creation)
- **Authentication**: Developer authorizes AccessiFix via GitHub OAuth / App authentication.
- **Workflow**:
  1. Engine clones repository (using secure server token vault for private repos if applicable).
  2. Runs Master Orchestrator remediation workflow.
  3. If status is `VERIFIED`, developer clicks **"Create Pull Request"**.
  4. Engine checks out base SHA, creates branch `accessifix/fix-<remediation-id>`, commits verified diff, pushes to remote origin, and opens a GitHub Pull Request with verification evidence.

---

## 4. Proposed System Architecture Diagram

```text
               REACT FRONTEND (landing-page-v2)
               (/ home & /app workspace UI)
                           │
                           ▼ HTTP REST
            FASTAPI ENGINE (accessifix-engine)
             /api/v1/remediations/workflow
             /api/v1/github/*
                           │
            ┌──────────────┴──────────────┐
            ▼                             ▼
   MasterOrchestrator           GitHubIntegrationService
   (engine/orchestrator/)        (engine/github/)
            │                             │
    ┌───────┼───────┐                     ▼
    ▼       ▼       ▼             GitHub Token Vault
 Scanner  Node AST Sandbox       (Encrypted DB / Vault)
          Intel   Rescan                  │
    │       │       │                     ▼
    └───────┼───────┘               GitHub REST API
            ▼                 (api.github.com/repos/...)
     RemediationReport                    │
   (status: "VERIFIED")        ┌──────────┼──────────┐
            │                  ▼          ▼          ▼
            └─────────────► Branch     Commit     Pull Request
```

---

## 5. Security & Credential Boundary

### Server-Side Token Security
- **Vaulting**: GitHub tokens (OAuth tokens, PATs, or Installation Tokens) MUST be encrypted at rest using AES-256-GCM server-side.
- **Secret Redaction**: GitHub credentials MUST NEVER be output in server logs, API responses, `RemediationReport` JSON, error tracebacks, or analytics.
- **Browser Boundary**: The React frontend NEVER receives raw GitHub secrets, App private keys, or long-lived server tokens. All GitHub actions are proxied via authenticated session cookies or short-lived JWTs to `/api/v1/github/*`.
- **LLM Boundary**: GitHub tokens and GitHub API metadata MUST NEVER be injected into LLM prompts or passed to AI patch generation services.

### Least Privilege Permissions
AccessiFix requests the absolute minimum required GitHub permissions:
- `contents: write`: To create remote branches and push commits containing verified patches.
- `pull_requests: write`: To create GitHub Pull Requests.
- `metadata: read`: To inspect repository default branches and commit SHAs.

---

## 6. Repository, Branch, Commit & PR Contracts

### Repository Identity Model
```typescript
interface GitHubRepositoryIdentity {
  provider: 'github';
  owner: string;            // e.g. "acme-corp"
  repo: string;             // e.g. "frontend-app"
  fullName: string;         // e.g. "acme-corp/frontend-app"
  cloneUrl: string;        // e.g. "https://github.com/acme-corp/frontend-app.git"
  defaultBranch: string;   // e.g. "main"
  isPrivate: boolean;
}
```

### Branch Naming Strategy
- **Pattern**: `accessifix/fix-<rule-id>-<remediation-id-short>`
- **Example**: `accessifix/fix-image-alt-a7d9f3`
- **Collision Handling**: If branch exists on remote origin, append timestamp suffix `accessifix/fix-image-alt-a7d9f3-178644`.

### Commit Contract
- **Message**:
  ```text
  fix(a11y): resolve accessibility rule violation 'image-alt'

  - Target File: src/components/ProductCard.tsx
  - Remediation ID: rem-9f8a2c1b
  - Verified Base SHA: 7fd1a60b01f91b314f59955a4e4d4e80d8edf11d
  - Verification Engine: AccessiFix Sandbox (Playwright + Axe-Core)

  Signed-off-by: AccessiFix Bot <bot@accessifix.dev>
  ```

### Pull Request Contract
- **Title**: `fix(a11y): resolve 'image-alt' violation in ProductCard.tsx`
- **Body**:
  ```markdown
  ## ♿ AccessiFix Verified Accessibility Remediation

  ### Summary
  AccessiFix detected an accessibility violation, isolated its source component, generated a surgical code fix, and verified resolution inside an isolated sandbox environment.

  | Property | Value |
  | --- | --- |
  | **Rule ID** | `image-alt` |
  | **Target Component** | `src/components/ProductCard.tsx` |
  | **Target Selector** | `img.product-image` |
  | **Base Commit SHA** | `7fd1a60b01f91b314f59955a4e4d4e80d8edf11d` |
  | **Sandbox Status** | `VERIFIED` |

  ### Deterministic Validation Checks
  - [x] Unified diff format valid
  - [x] AST syntax check passed
  - [x] Target file boundary preserved

  ### Runtime Verification Proof
  - **Before**: Violation Present (`img.product-image` missing `alt` attribute)
  - **After**: Violation Resolved (`alt={title}` added; 0 violations on re-scan)

  ---
  *Automatically generated and verified by [AccessiFix](https://accessifix.dev).*
  ```

---

## 7. SHA Integrity & Stale Repository Strategy
Before creating a remote branch or pushing a commit, the GitHub Publishing Layer performs a mandatory SHA integrity check:

```text
current_remote_head_sha = github_api.get_branch_sha(owner, repo, target_branch)
if current_remote_head_sha != remediation_report.verified_base_commit_sha:
    return PublicationResult(
        status="BASE_COMMIT_STALE",
        error="Target branch has advanced since verification. Re-run remediation on latest commit."
    )
```

This prevents applying patches tested on commit A against a modified codebase at commit B.

---

## 8. Idempotency Strategy
- Every remediation run generates a unique `remediation_id` (e.g. `rem-9f8a2c1b`).
- When a user clicks "Create Pull Request" multiple times for the same remediation, the server looks up existing publication records for `remediation_id`.
- If a PR already exists, the API returns the existing PR URL with HTTP 200 `PULL_REQUEST_EXISTS` instead of opening duplicate PRs.

---

## 9. State Machine Transitions

```text
               DISCONNECTED
                    │
                    ▼ (User OAuth Auth)
                CONNECTED
                    │
                    ▼ (Select Repo & Commit)
            REMEDIATION_RUNNING
                    │
            ┌───────┴───────┐
            ▼               ▼
      (Checks Fail)   (Sandbox Passes)
         FAILED           VERIFIED
                            │
                            ▼ (Click "Create PR")
                    CHECKING_SHA_INTEGRITY
                            │
            ┌───────────────┴───────────────┐
            ▼                               ▼
       (SHA Stale)                    (SHA Matches)
    BASE_COMMIT_STALE                CREATING_BRANCH
                                            │
                                            ▼
                                     CREATING_COMMIT
                                            │
                                            ▼
                                       PUSHING_REMOTE
                                            │
                                            ▼
                                  PULL_REQUEST_CREATED
```

---

## 10. Proposed API Endpoints

### 1. `GET /api/v1/github/status`
- **Purpose**: Check current user's GitHub connection status.
- **Response**: `{ "connected": true, "username": "octocat", "scopes": ["contents:write", "pull_requests:write"] }`

### 2. `GET /api/v1/github/authorize`
- **Purpose**: Initiates GitHub OAuth authorization flow.

### 3. `GET /api/v1/github/callback`
- **Purpose**: OAuth redirect handler; exchanges code for token and stores encrypted in session vault.

### 4. `GET /api/v1/github/repositories`
- **Purpose**: List user's accessible GitHub repositories.

### 5. `POST /api/v1/github/remediations/{remediation_id}/publish`
- **Purpose**: Publish verified remediation patch to GitHub (branch, commit, PR).
- **Request Body**: `{}` (authoritative remediation data is retrieved from backend cache).
- **Response**:
  ```json
  {
    "status": "PUBLISHED",
    "remediation_id": "rem-9f8a2c1b",
    "repository": "octocat/hello-world",
    "branch": "accessifix/fix-image-alt-rem-9f8a",
    "commit_sha": "d3b07384...",
    "pull_request_url": "https://github.com/octocat/hello-world/pull/42",
    "pull_request_number": 42,
    "published_at": "2026-08-11T10:30:00Z"
  }
  ```

---

## 11. Implemented Module Structure
The GitHub Integration module resides in `accessifix-engine/engine/github/`:
- `engine/github/publisher.py`: `GitHubPublisher` enforcing 8 publication gates, fingerprint verification, TOCTOU check, in-memory diff applier, Git Data API operations, and PR creation.
- `engine/github/client.py`: Async GitHub REST API client (using `httpx`) with Git Data API methods and automatic token redaction.
- `engine/github/auth.py`: `GitHubAuthManager` managing OAuth URL generation, state tokens, code exchange, and profile lookups.
- `engine/github/vault.py`: `TokenVault` providing AES-256-GCM authenticated encryption for access tokens.
- `engine/github/models.py`: Pydantic models for GitHub identities, credentials, branches, commits, rate limits, and publication results.
- `engine/github/exceptions.py`: Typed taxonomy of GitHub and publication errors.
- `engine/api/github.py`: FastAPI endpoints for authorize, callback, status, disconnect, and remediation publication.

