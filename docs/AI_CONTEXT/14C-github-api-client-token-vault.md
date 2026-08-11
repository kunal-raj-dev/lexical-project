# ACCESSIFIX — MICRO-STEP 14C
# GITHUB API CLIENT & SECURE TOKEN VAULT

## 1. Implementation Status
COMPLETE.

## 2. Official GitHub Authentication Findings
GitHub API supports multiple authentication strategies:
- **OAuth Apps**: Uses OAuth scopes (`repo`, `read:user`). Token lifetime is typically non-expiring unless revoked or configured.
- **GitHub Apps**: Uses granular permissions (`contents: write`, `pull_requests: write`). Utilizes short-lived Installation Access Tokens (valid for 1 hour) or User Access Tokens.
- **Personal Access Tokens (PATs)**: Fine-grained or classic tokens with explicit expiration dates.

## 3. Authentication Model Compatibility Decision
To maintain flexibility across OAuth Apps, GitHub Apps, and PATs, `engine/github/` is built **authentication-model agnostic**. `GitHubClient` receives a generic `GitHubCredential` or access token string rather than hard-coding OAuth-specific parameters.

## 4. GitHub REST Client Architecture
- **Location**: `accessifix-engine/engine/github/client.py`
- **Transport**: Async `httpx.AsyncClient` with configurable timeout.
- **Headers**:
  - `Accept: application/vnd.github+json`
  - `X-GitHub-Api-Version: 2022-11-28`
  - `User-Agent: AccessiFix-Engine/1.0`
  - `Authorization: Bearer <token>` (when credential provided)
- **Methods Implemented** (Read-Only / Metadata):
  - `get_authenticated_user() -> GitHubUser`
  - `get_repository(owner, repo) -> GitHubRepository`
  - `list_user_repositories(visibility) -> List[GitHubRepository]`
  - `get_branch(owner, repo, branch_name) -> GitHubBranch`
  - `get_commit(owner, repo, commit_sha) -> GitHubCommit`
  - `get_rate_limit() -> GitHubRateLimitInfo`

## 5. Credential Abstraction
- Model: `GitHubCredential` (`engine/github/models.py`)
- Fields: `credential_id`, `token_type` (`TokenType.OAUTH_ACCESS_TOKEN`, `GITHUB_APP_USER_TOKEN`, `GITHUB_APP_INSTALLATION_TOKEN`, `FINE_GRAINED_PAT`), `account_login`, `installation_id`, `created_at`, `expires_at`, `scopes`, `encrypted_secret` (excluded from serialization).

## 6. Token Vault Architecture
- **Location**: `accessifix-engine/engine/github/vault.py` (`TokenVault`)
- Provides AES-256-GCM encryption and decryption primitives.
- Payload format: `v1:<base64(nonce_12_bytes + ciphertext_and_tag)>`.

## 7. Encryption Design
- Uses `cryptography.hazmat.primitives.ciphers.aead.AESGCM`.
- Generates a fresh, cryptographically secure 96-bit (12-byte) random IV (`os.urandom(12)`) for every single encryption operation.
- Validates ciphertext integrity and authentication tags on decryption; raises `DecryptionError` if tampered with or wrong key is provided.

## 8. Key Management
- Key source: `GITHUB_TOKEN_ENCRYPTION_KEY` environment variable or explicit `GitHubConfig` setting.
- Accepts 32-byte raw string, 64-character hex string, or derives 32-byte key via SHA-256.
- Raises `EncryptionKeyMissingError` safely if encryption is attempted without a key configured.
- Ephemeral keys used dynamically for unit testing without hard-coding secrets.

## 9. Secret Redaction
- `GitHubAPIError._redact_secrets()` sanitizes error messages and response texts using regex for GitHub token prefixes (`ghp_`, `gho_`, `ghu_`, `ghs_`, and `Bearer`).
- `GitHubCredential.__repr__()` and `__str__()` explicitly mask secrets (`token=***REDACTED***`).
- Secrets are excluded from Pydantic `model_dump()` output (`exclude=True`).

## 10. Token Expiration Handling
- `GitHubCredential.is_expired()` compares `expires_at` against `datetime.now(timezone.utc)`.
- `TokenVault.retrieve_secret()` raises `CredentialExpiredError` if token is expired.

## 11. GitHub Error Model
Typed exceptions inheriting from `GitHubError` (`engine/github/exceptions.py`):
- `GitHubAPIError` (Base HTTP error)
- `GitHubAuthenticationError` (401)
- `GitHubAuthorizationError` (403)
- `GitHubNotFoundError` (404)
- `GitHubConflictError` (409)
- `GitHubValidationError` (422)
- `GitHubRateLimitError` (429 / 403 rate limit)
- `GitHubTimeoutError` (Timeout)
- `GitHubNetworkError` (Network failure)
- `CredentialVaultError`, `EncryptionKeyMissingError`, `DecryptionError`, `CredentialExpiredError`

## 12. Rate Limit Handling
`_check_rate_limit_headers()` inspects `x-ratelimit-remaining`, `x-ratelimit-limit`, and `x-ratelimit-reset`. Raises `GitHubRateLimitError` with timestamp and limit metadata when limit is exceeded.

## 13. Timeout Handling
Explicit configurable timeout (`GITHUB_HTTP_TIMEOUT`, default 10.0s). Catches `httpx.TimeoutException` and raises `GitHubTimeoutError`.

## 14. Retry Handling
Transient network errors are cleanly mapped to `GitHubNetworkError` without un-bounded retry loops.

## 15. API Models
Pydantic DTOs created in `engine/github/models.py`:
- `GitHubCredential`, `GitHubUser`, `GitHubRepository`, `GitHubBranch`, `GitHubCommit`, `GitHubRateLimitInfo`.

## 16. Test Strategy
- **Unit Tests**: Mocked HTTP responses using `unittest.mock.patch` on `httpx.AsyncClient.request` (`test_github_client.py`) and cryptographic round-trip tests (`test_github_vault.py`).
- **Live Integration Tests**: Gated by `RUN_GITHUB_INTEGRATION_TESTS=1` in `test_github_live.py`.

## 17. Unit Test Results
23 passed, 2 skipped (live tests skipped by default).
- `test_github_vault.py`: 12 passed.
- `test_github_client.py`: 11 passed.

## 18. Optional Live Integration Test Status
Executed with `RUN_GITHUB_INTEGRATION_TESTS=1`:
- `test_live_public_repository_lookup`: **PASS** (`octocat/Hello-World` metadata retrieved via HTTPS REST API).
- `test_live_public_commit_lookup`: **PASS** (Commit SHA metadata retrieved).

## 19. Security Verification
- Secrets verified absent from logs, repr output, and exception tracebacks.
- Encryption key handling validated.
- Nonce uniqueness verified across identical plaintext encryptions.

## 20. Files Created
- `accessifix-engine/engine/github/__init__.py`
- `accessifix-engine/engine/github/config.py`
- `accessifix-engine/engine/github/exceptions.py`
- `accessifix-engine/engine/github/models.py`
- `accessifix-engine/engine/github/vault.py`
- `accessifix-engine/engine/github/client.py`
- `accessifix-engine/tests/unit/test_github_vault.py`
- `accessifix-engine/tests/unit/test_github_client.py`
- `accessifix-engine/tests/integration/test_github_live.py`

## 21. Files Modified
- `accessifix-engine/requirements.txt` (Added `cryptography>=41.0.0`)
- `docs/AI_CONTEXT/CURRENT_STATE.md`

## 22. Files Intentionally Unchanged
- `accessifix-engine/engine/orchestrator/*` (MasterOrchestrator untouched)
- `accessifix-engine/engine/api/*` (API routes untouched)
- `landing-page-v2/*` (Frontend untouched)

## 23. Documentation Updated
- `docs/AI_CONTEXT/14C-github-api-client-token-vault.md` (Created)
- `docs/AI_CONTEXT/CURRENT_STATE.md` (Updated)

## 24. Proven
- AES-256-GCM token vault encryption, decryption, nonce generation, and secret redaction.
- `GitHubClient` REST API transport, headers, error classification, and rate limit parsing.
- Read-only live GitHub REST API integration tests.

## 25. Proven Only in Tests
- `TokenVault` storage primitives (in-memory store).
- GitHub error response status code mappings (mocked httpx responses).

## 26. Unproven
- Real OAuth login callback endpoints.
- Remote Git branch creation, commit pushing, and Pull Request creation.

## 27. Known Limitations
- Credentials are currently stored in `TokenVault` in-memory store; database persistence will be added in future steps.

## 28. Exactly ONE Recommended Next Micro-Step
**Micro-Step 14D — GitHub OAuth Authentication Flow**: Implement the FastAPI backend endpoints for initiating GitHub OAuth (`GET /api/v1/github/authorize`), handling OAuth redirect callbacks (`GET /api/v1/github/callback`), and retrieving user connection status (`GET /api/v1/github/status`).
