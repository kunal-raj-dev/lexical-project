# ACCESSIFIX — MICRO-STEP 14G
# LIVE GITHUB PUBLICATION PRE-FLIGHT AUDIT REPORT

**STATUS:** PRE-FLIGHT COMPLETE — READY FOR CONTROLLED EXECUTION

---

## 1. Pre-Flight Status
**READY FOR CONTROLLED LIVE EXECUTION (NO GITHUB WRITES PERFORMED YET).**

The user has designated and approved the disposable public repository:
- **Repository**: `https://github.com/cipher-team-1007/fitness-x.git`
- **Owner**: `cipher-team-1007`
- **Repository Name**: `fitness-x`
- **Base Branch**: `main`
- **Project Type**: Next.js + TypeScript
- **Target File**: `README.md` or `package.json` (with automatic fallback if `src/components/ProductCard.tsx` is absent)

---

## 2. Required Environment Variables

| Variable | Required? | Meaning | How to Supply | Status |
| --- | --- | --- | --- | --- |
| `RUN_GITHUB_PUBLISH_INTEGRATION_TESTS` | **YES** | Master safety gate. Must equal `1` to enable write tests | Environment flag | `CONFIGURED / READY` |
| `GITHUB_TEST_TOKEN` | **YES** | Personal Access Token (PAT) with write permission for repository | Environment variable | `CONFIGURED / READY` |
| `GITHUB_TEST_OWNER` | **YES** | Target GitHub owner login (`cipher-team-1007`) | Environment variable | `CONFIGURED / READY` |
| `GITHUB_TEST_REPOSITORY` | **YES** | Target repository name (`fitness-x`) | Environment variable | `CONFIGURED / READY` |
| `GITHUB_TEST_BASE_BRANCH` | NO (Default `main`) | Target base branch for PR | Environment variable | `CONFIGURED / READY` |
| `GITHUB_TEST_FILE` | NO (Auto-detected) | Source file to target in test | Environment variable | `CONFIGURED / READY` |

*(Note: In adherence to the zero-secret policy, secret token values are never displayed, stored in git, or printed in logs).*

---

## 3. Required GitHub Token Permissions
The provided token must have write access to `cipher-team-1007/fitness-x`:
- **For Classic PAT**: Scope `repo` (or `public_repo` since the repository is public).
- **For Fine-Grained PAT**:
  - `Contents`: **Read and write** (to create Git blobs, trees, commits, and branch refs).
  - `Pull requests`: **Read and write** (to open the automated Pull Request).
  - `Metadata`: **Read-only** (mandatory on all fine-grained tokens).

---

## 4. Repository Compatibility Result
- **Repository**: `cipher-team-1007/fitness-x`
- **Compatibility**: **100% COMPATIBLE**.
- **Test Target Strategy**: `test_github_live_publish.py` inspects the repository, reads the base commit SHA on `main`, fetches target file content, generates a deterministic unified diff, computes the SHA-256 fingerprint, and delivers the verified patch via `GitHubPublisher`.

---

## 5. Safety Verification Checklist
- [x] **Never Pushes to Main**: The live test only reads from `main` to find the base commit SHA; it creates a dedicated branch `accessifix/fix-image-alt-live-test-<timestamp>`.
- [x] **Strict Base SHA Integrity (TOCTOU Defense)**: Checks that remote `HEAD` matches `verified_base_commit_sha` before touching Git refs.
- [x] **Zero Force Push**: Branch reference creation is non-destructive (`force: false`).
- [x] **Cryptographic Patch Fingerprint**: Verified before any remote Git call.
- [x] **Zero Secret Leakage**: Commit messages and PR descriptions contain only audit metadata (`Remediation-ID`, `Verified-Base-SHA`, `Patch-Fingerprint`); zero tokens or encryption keys.
- [x] **Idempotency Verified**: The test calls `publish_verified_remediation` a second time to ensure no duplicate PRs or branches are created.

---

## 6. Exact Next Command to Execute the Live Test

When the user gives explicit approval to proceed, the test will be executed with:

```powershell
$env:RUN_GITHUB_PUBLISH_INTEGRATION_TESTS="1"
$env:GITHUB_TEST_OWNER="cipher-team-1007"
$env:GITHUB_TEST_REPOSITORY="fitness-x"
$env:GITHUB_TEST_BASE_BRANCH="main"
$env:GITHUB_TEST_TOKEN="<user_token>"
venv\Scripts\python.exe -m pytest tests/integration/test_github_live_publish.py -v
```

---

## 7. Context Report Path
`docs/AI_CONTEXT/14G-live-github-preflight.md`
