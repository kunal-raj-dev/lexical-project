# ACCESSIFIX — MICRO-STEP 14E-A
# VERIFIED PATCH PUBLICATION CONTRACT + THREAT MODEL

**STATUS:** DESIGN COMPLETE — IMPLEMENTATION NOT STARTED

---

## 1. Objective
Define the formal safety contract, cryptographic verification boundaries, branch/commit/PR models, idempotency rules, and comprehensive security threat model for publishing verified accessibility patches to GitHub repositories without implementing any write operations yet.

## 2. Actual Existing Architecture Verified
Inspection of `engine/orchestrator/master_workflow.py`, `engine/orchestrator/report_builder.py`, `engine/models/report.py`, and `engine/github/`:
- **Repository Acquisition**: `RepositoryAcquirer` clones public Git URLs and strictly verifies commit SHAs using `git checkout <sha>` and `git rev-parse HEAD` (**PROVEN**).
- **Remediation Execution**: `MasterOrchestrator` runs AST mapping, AI patch generation, AST syntax validation, sandbox application, and Playwright+Axe re-scanning (**PROVEN**).
- **Evidence Reporting**: `RemediationReportBuilder` assembles `RemediationReport` with `final_status == "VERIFIED"` only when Axe-core re-scan confirms violation resolution (**PROVEN**).
- **GitHub Integration**: Client transport (`GitHubClient`), AES-256-GCM token vault (`TokenVault`), and OAuth authorization (`GitHubAuthManager`) are fully implemented and unit-tested (**PROVEN**).

## 3. Publication Authority Boundary
The GitHub publication layer is strictly a **Publication & Delivery Channel**.
- **CANNOT**: Generate patches, modify diffs, invoke LLMs, bypass AST validation, bypass Sandbox execution, or declare a failed remediation verified.
- **MUST**: Reject any publication request unless `RemediationReport.final_status == "VERIFIED"`.

```text
Remediation Engine (Authority)
         │
         ▼
[final_status == "VERIFIED"]
         │
         ▼
GitHubPublisher (Delivery Channel)
         │
         ▼
GitHub API (Remote PR Creation)
```

## 4. Publication Input Contract & Field Ownership

| Field | Description | Authoritative Owner | Frontend Modifiable? | AI Modifiable? | Verification Method |
| --- | --- | --- | --- | --- | --- |
| `remediation_id` | Unique UUID for remediation run | Master Orchestrator | No | No | Backend DB / Cache Lookup |
| `repository` | Target GitHub repository (`owner/repo`) | Repository Acquirer | No | No | Acquired Git URL parsing |
| `verified_base_commit_sha` | Base commit SHA verified during scan | Repository Acquirer | No | No | `git rev-parse HEAD` check |
| `unified_diff` | Verified code modification diff | Patch Generator / Validator | No | Yes (Propose only) | AST Validation + Sandbox Re-scan |
| `files_changed` | List of modified source paths | Patch Plan / Validator | No | No | AST Single-file constraint |
| `final_status` | Status of remediation (`VERIFIED`) | Sandbox Executor | No | No | Axe-core violation delta |
| `patch_fingerprint` | SHA-256 cryptographic identity | Report Builder | No | No | Recomputed prior to publishing |

## 5. Verified Patch Identity Strategy
To ensure that the patch sent to GitHub is mathematically identical to the patch tested in the sandbox, a cryptographic fingerprint is generated:

```text
patch_fingerprint = SHA-256("v1:" + repository + ":" + verified_base_commit_sha + ":" + canonicalize_diff(unified_diff))
```

### Canonicalization Rules:
1. Normalize all line endings to LF (`\n`).
2. Strip trailing whitespace from all lines.
3. Preserve standard unified diff chunk headers (`@@ -start,len +start,len @@`) and modified lines (`+`, `-`, ` `).
4. Recomputed by `GitHubPublisher` prior to creating remote Git trees. If fingerprint mismatches, execution halts with `INVALID_PATCH_FINGERPRINT`.

## 6. Base Commit SHA Integrity & TOCTOU Defense
**Time-of-Check to Time-of-Use (TOCTOU) Threat**: If a developer pushes commits to their repository's default branch after AccessiFix runs verification, pushing a patch built against the old commit could cause conflicts or regressions.

### Precondition Check:
1. Query remote branch `HEAD` via `GET /repos/{owner}/{repo}/branches/{default_branch}`.
2. Compare remote `HEAD` commit SHA with `verified_base_commit_sha`.
3. If `remote_head_sha != verified_base_commit_sha`:
   - Halt execution immediately with `BASE_COMMIT_STALE`.
   - Do NOT create remote branches. Do NOT create commits.
   - Return clear guidance: *"Default branch has advanced from {verified_sha[:7]} to {remote_sha[:7]}. Please re-run remediation on the latest commit."*

## 7. Branch Naming & Sanitization Strategy
- **Pattern**: `accessifix/fix-<sanitized-rule-id>-<short-remediation-id>`
- **Example**: `accessifix/fix-image-alt-a7d9f3b2`
- **Sanitization**:
  - `rule_id`: Alphanumeric and hyphens only (`^[a-z0-9-]+$`), lowercase, max 30 chars.
  - `short_remediation_id`: First 8 characters of UUID.
- **Collision Handling**:
  - If branch already exists with matching commit SHA -> return existing PR URL (idempotent).
  - If branch exists with different commit -> append unix timestamp suffix (`accessifix/fix-image-alt-a7d9f3b2-1700000000`).

## 8. Commit Contract & Metadata Trailers
- **Author**: `AccessiFix Bot <bot@accessifix.io>` (or connected developer identity if authorized).
- **Committer**: `AccessiFix Engine <engine@accessifix.io>`.
- **Commit Message**:
  ```text
  fix(a11y): resolve accessibility violation '{rule_id}'

  Remediated by AccessiFix automated accessibility engine.
  Verification status: VERIFIED (Playwright + Axe-Core runtime re-scan)

  Target File: {file_path}
  Target Selector: {target_selector}
  Remediation-ID: {remediation_id}
  Verified-Base-SHA: {verified_base_commit_sha}
  Patch-Fingerprint: {patch_fingerprint}
  ```
- **Zero-Secret Rule**: Commits MUST NOT contain tokens, keys, passwords, internal `/tmp` file paths, or LLM prompts.

## 9. Pull Request Markdown Contract
- **Title**: `fix(a11y): resolve '{rule_id}' in {component_or_file}`
- **Body Markdown Structure**:
  ```markdown
  ## ♿ Accessibility Remediation Summary

  AccessiFix has generated and mathematically verified a code fix for an accessibility violation.

  - **Rule ID**: `{rule_id}`
  - **Impact**: `{impact}`
  - **Target Selector**: `{target_selector}`
  - **Component / File**: `{file_path}`

  ---

  ### 🔍 Root Cause Analysis
  {root_cause_description}

  ---

  ### 🛡️ Verification Proof
  This patch was executed in an isolated sandbox and re-scanned using Playwright + Axe-Core:
  - **Before Fix**: Violation Present ❌
  - **After Fix**: Violation Resolved ✅
  - **Deterministic AST Validation**: All {count} checks passed (Syntax, Bounds, Scope) ✅

  ---

  ### 📦 Audit Metadata
  - **Remediation ID**: `{remediation_id}`
  - **Verified Base SHA**: `{verified_base_commit_sha}`
  - **Patch Fingerprint**: `{patch_fingerprint}`
  ```

## 10. Publication State Machine

```text
[READY]
   │
   ▼
[PRECHECKING] (Validates final_status == VERIFIED & Auth token)
   │
   ▼
[BASE_SHA_VERIFYING] (Validates remote HEAD == verified_base_commit_sha)
   │
   ▼
[BRANCH_CREATING] (Creates Git branch ref on remote repository)
   │
   ▼
[PATCH_APPLYING] (Creates Git tree with updated file blob)
   │
   ▼
[COMMIT_CREATING] (Creates Git commit object referencing parent base SHA)
   │
   ▼
[PUSHING] (Updates branch ref to point to new commit object)
   │
   ▼
[PR_CREATING] (Opens Pull Request targeting repository default branch)
   │
   ▼
[PUBLISHED] (Stores publication record and returns PR URL)
```

## 11. Idempotency Strategy
- Stored by `remediation_id` in `_publications_store`.
- If a user clicks "Open Pull Request" multiple times, subsequent requests return the existing `pull_request_url` and `commit_sha` with HTTP 200 without creating duplicate branches or PRs.
- An in-flight lock prevents race conditions from concurrent publish requests on the same `remediation_id`.

## 12. Partial Failure & Recovery Strategy

| Failure Point | Remote State | Safe Recovery Action | User Message |
| --- | --- | --- | --- |
| Base SHA Mismatch | None | Halt before write | "Base commit is stale. Re-scan required." |
| Branch Creation Fails | None | Safe to retry | "Failed to create remote branch." |
| Commit Creation Fails | Empty Branch | Delete created branch if empty | "Failed to construct Git commit." |
| Push / Ref Update Fails | Unlinked Commit | Safe to retry push | "Failed to push commit to branch." |
| PR Creation Fails | Pushed Branch | Retry PR creation targeting existing branch | "Branch pushed, but PR creation failed. Click to retry PR." |

## 13. Comprehensive Security Threat Model

| # | Threat | Attack Scenario | Impact | Mitigation | Enforcement Layer |
| --- | --- | --- | --- | --- | --- |
| 1 | **Unverified Patch** | Client sends publish request for failed scan | Broken code pushed to repo | Strict check: `final_status == "VERIFIED"` | Backend Publisher |
| 2 | **Patch Substitution** | Attacker tampers with diff between scan and publish | Malicious payload committed | Cryptographic `patch_fingerprint` recomputation | Backend Publisher |
| 3 | **Stale Repository (TOCTOU)** | Repo main branch advances after scan | Regressions / merge conflicts | Remote HEAD SHA comparison before branch creation | Backend Publisher |
| 4 | **Token Theft** | Attacker intercepts stored GitHub access token | Repo compromise | AES-256-GCM vault, memory-only session binding | Token Vault |
| 5 | **Token Exposure** | Token leaked in PR body or commit log | Credential leak | Regex redaction in logs/exceptions/PR builder | PR Builder / Client |
| 6 | **Branch Injection** | Attacker crafts malicious rule ID (`main`, `HEAD`) | Overwrites existing branch | Strict regex sanitization (`^[a-z0-9-]+$`) | Branch Builder |
| 7 | **Repo Confusion** | Attacker requests publish to unauthorized repo | Unauthorized repo write | Repository identity bound to acquisition snapshot | Backend Publisher |
| 8 | **Duplicate PR Flood** | User spam-clicks publish button | PR clutter | Idempotent publication cache by `remediation_id` | Backend Publisher |
| 9 | **Partial Publication** | Push succeeds but PR creation fails | Orphaned branch | Idempotent resume flow for existing branch | Backend Publisher |
| 10 | **Prompt Injection** | Attacker crafts HTML to hijack LLM | Malicious diff proposed | Deterministic AST validator + Sandbox re-scan | Orchestrator Engine |
| 11 | **Unauthorized Access** | Unauthenticated user calls publish endpoint | Unauthorized write | Session auth validation before publish | API Router |
| 12 | **Unintended File Changes** | LLM modifies files outside target component | Broad repo changes | Single-file constraint enforcement | Patch Validator |
| 13 | **Secret in Commit** | API keys or server paths in commit diff | Information leak | Diff sanitization & zero internal path leaks | PR Builder |
| 14 | **Concurrent Publishes** | Two simultaneous publish calls for same run | Double PR creation | In-flight publish lock by `remediation_id` | Publisher Service |
| 15 | **GitHub Rate Limits** | High volume of API requests | 429 API block | Rate-limit header tracking & backoff | GitHub Client |
| 16 | **Force Push Attack** | System overwrites existing commits | Commit history loss | Never use `force: true` when updating refs | GitHub Client |

## 14. Frontend / Backend Trust Boundary
- The frontend submits ONLY `{ "remediation_id": "<uuid>" }`.
- The frontend CANNOT submit diffs, commit SHAs, or verification statuses.
- The backend retrieves the authoritative remediation record, recomputes the cryptographic fingerprint, verifies base SHA integrity, and executes publication.

## 15. GitHub Permissions & Authorization Model
- Required GitHub Permissions:
  - `contents: write` (Create branch, create blob, create tree, create commit, update ref).
  - `pull_requests: write` (Open Pull Request).
  - `metadata: read` (Query repository and branch default ref).
- For OAuth Apps: Scope `repo` (or `public_repo` for public repos).

## 16. Auditability & Logging
- Every publication event logs: `remediation_id`, `repository`, `verified_base_commit_sha`, `branch_name`, `commit_sha`, `pull_request_url`, `timestamp`.
- Zero sensitive data (tokens, secret keys) is ever logged.

## 17. REST API Contract Design

### `POST /api/v1/github/remediations/{remediation_id}/publish`

#### Request:
- Headers: `Cookie: accessifix_session=<session_id>` or `X-Session-ID: <session_id>`
- Body: `{}` (or optional `{ "repository": "owner/repo" }`)

#### Success Response (HTTP 200 / 201):
```json
{
  "status": "PUBLISHED",
  "remediation_id": "9f8a2c1b-4d3e-4a5f-8b2c-1d3e5f7a9b1c",
  "repository": "octocat/Hello-World",
  "branch": "accessifix/fix-image-alt-9f8a2c1b",
  "commit_sha": "d3b07384d113edec49eaa6238ad5ff00",
  "pull_request_url": "https://github.com/octocat/Hello-World/pull/42",
  "published_at": "2026-08-11T10:30:00Z"
}
```

#### Error Responses:
- `400 Bad Request`: `{"error": "INVALID_PATCH_FINGERPRINT", "message": "Patch fingerprint mismatch."}`
- `401 Unauthorized`: `{"error": "GITHUB_NOT_CONNECTED", "message": "GitHub account not connected."}`
- `404 Not Found`: `{"error": "REMEDIATION_NOT_FOUND", "message": "Remediation ID not found."}`
- `409 Conflict`: `{"error": "BASE_COMMIT_STALE", "message": "Target repository branch has advanced."}`
- `422 Unprocessable Entity`: `{"error": "NOT_VERIFIED", "message": "Only VERIFIED remediations can be published."}`
- `502 Bad Gateway`: `{"error": "GITHUB_API_ERROR", "message": "Failed to communicate with GitHub API."}`

## 18. What Was Intentionally NOT Implemented
- NO code implementation of `publisher.py`.
- NO remote branch creation, git push, or PR creation against GitHub.
- NO modifications to `MasterOrchestrator`, `PatchGenerator`, `PatchValidator`, `SandboxExecutor`, or `landing-page-v2/`.

## 19. Files Created & Modified
- `docs/decisions/ADR-003-verified-patch-publication.md` (Created)
- `docs/AI_CONTEXT/14E-A-publication-contract.md` (Created)
- `docs/AI_CONTEXT/CURRENT_STATE.md` (Updated)

## 20. Proven vs Designed vs Unproven
- **PROVEN**: Remediation verification engine, evidence report builder, AES-256-GCM token vault, and GitHub OAuth authentication flow.
- **DESIGNED**: Publication authority contract, cryptographic patch fingerprinting, TOCTOU base SHA integrity defense, branch/commit/PR models, and 16-point security threat model.
- **UNPROVEN**: Live GitHub PR publication against real remote repositories.

## 21. Known Limitations
- If a target repository's default branch advances before a developer clicks "Open Pull Request", re-running verification is required.

## 22. Exactly ONE Recommended Next Micro-Step
**Micro-Step 14E-B — GitHub Publisher Implementation**: Implement `GitHubPublisher` in `engine/github/publisher.py` (and the `POST /api/v1/github/remediations/{remediation_id}/publish` endpoint) following this exact contract and threat model, with comprehensive unit and integration tests using mocked GitHub Git Data API responses.
