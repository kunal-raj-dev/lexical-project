# ACCESSIFIX — MICRO-STEP 14D
# GITHUB AUTHENTICATION & CONNECTION FLOW

**STATUS:** COMPLETE & VERIFIED

---

## 1. Objective
Implement the server-side GitHub OAuth 2.0 authorization, CSRF state protection, code exchange, encrypted token vaulting, connection status querying, and disconnection lifecycle in isolation from remediation or PR publishing.

## 2. Official GitHub Authentication Findings
GitHub Web Application OAuth Flow specifications:
- **Authorization URL**: `https://github.com/login/oauth/authorize`
- **Required Query Parameters**: `client_id`, `redirect_uri`, `scope`, `state` (CSRF token).
- **Token Endpoint**: `https://github.com/login/oauth/access_token`
- **Exchange Payload**: `POST` with `client_id`, `client_secret`, `code`, `redirect_uri` and header `Accept: application/json`.
- **Response Structure**: `{"access_token": "gho_...", "token_type": "bearer", "scope": "..."}`.

## 3. Authentication Mechanism Selected
**Server-Side GitHub OAuth App Flow** with AES-256-GCM token vaulting.

## 4. Why It Was Selected
- Compatible with developer GitHub accounts for automated branch creation and Pull Request opening.
- Keeps confidential credentials (`client_secret`, `access_token`) 100% server-side.
- Zero client-side token exposure.

## 5. Authorization Flow
1. Frontend calls `GET /api/v1/github/authorize`.
2. Server validates redirect destination (open redirect protection).
3. Server generates cryptographically random 32-byte state (`secrets.token_urlsafe(32)`).
4. State is stored in memory mapped to `session_id` with 600s TTL.
5. Server redirects browser (HTTP 307) to GitHub OAuth consent page.

## 6. State / CSRF Protection
- Random 32-byte token bound to session context.
- Single-use consumption: deleted immediately upon callback lookup (replay attack prevention).
- Rejects missing, mismatched, or expired states with `GitHubInvalidStateError` (HTTP 400).

## 7. Callback Flow
1. GitHub redirects user back to `GET /api/v1/github/callback?code=...&state=...`.
2. If `error` parameter present (user denied auth), redirects to `/app?github=denied&error=...`.
3. Validates and consumes state token.
4. Server exchanges `code` with GitHub token endpoint.
5. Server queries GitHub API (`GET /user`) to obtain authenticated profile (`login`, `id`, `avatar_url`).
6. Encrypts and stores credential in `TokenVault`.
7. Redirects browser to `/app?github=connected` (NO secrets or tokens in URL).

## 8. Token Exchange
Performed entirely server-side via async `httpx.AsyncClient` POST to GitHub token URL. The browser never sees authorization codes or client secrets.

## 9. Token Storage
Reuses `TokenVault` (`engine/github/vault.py`). Encrypts access tokens using AES-256-GCM with fresh 96-bit random IVs.

## 10. Session / Connection Model
- Connection bound to `accessifix_session` cookie (or `X-Session-ID` header).
- `_connections_store` caches non-sensitive profile metadata (`login`, `user_id`, `avatar_url`).
- Designed to migrate cleanly to future multi-tenant user models without global singletons.

## 11. Status Endpoint
`GET /api/v1/github/status`:
Returns safe JSON metadata:
```json
{
  "connected": true,
  "github_login": "octocat",
  "github_user_id": 583231,
  "avatar_url": "https://avatars.githubusercontent.com/u/583231",
  "scopes": ["repo", "read:user"],
  "expires_at": null
}
```

## 12. Disconnect Behavior
`POST /api/v1/github/disconnect`:
- Deletes encrypted credential from `TokenVault`.
- Removes session association from memory.
- Returns `{"connected": false, "disconnected": true}` (Idempotent).

## 13. Secret Handling
- `client_secret` and `access_token` never appear in URLs, JSON responses, error tracebacks, or logs.
- `GitHubConfig.__repr__()` masks `client_secret` as `SET`/`NOT_SET`.

## 14. Open Redirect Protection
`_validate_redirect_url()` verifies custom redirect hosts against `config.allowed_redirect_hosts` (`localhost`, `127.0.0.1`). Unauthorized external domains raise `GitHubOpenRedirectError` (HTTP 400).

## 15. Error Model
Typed exceptions inheriting from `GitHubAuthError`:
- `GitHubAuthNotConfiguredError` (503)
- `GitHubAuthorizationDeniedError` (Redirect with `?github=denied`)
- `GitHubInvalidStateError` (400)
- `GitHubStateExpiredError` (400)
- `GitHubTokenExchangeError` (502)
- `GitHubIdentityLookupError` (502)
- `GitHubOpenRedirectError` (400)

## 16. Security Threat Model

| Threat | Impact | Mitigation | Test Verification |
| --- | --- | --- | --- |
| CSRF Attack | Unauthorized connection linking | Cryptographic single-use random state with 10m TTL | `test_6_valid_state_consumed_once`, `test_7_missing_or_invalid_state_fails` |
| State Replay | Reusing intercepted state | Instant state consumption on lookup | `test_6_valid_state_consumed_once` |
| Token Interception | Plaintext token theft | AES-256-GCM vault, Server-side code exchange | `test_11_full_callback_flow_success` |
| Open Redirect | Phishing redirection | Domain allowlist verification | `test_4_open_redirect_rejected` |
| Secret Leakage | Credential theft | Token redaction, repr masking, no tokens in URLs | `test_1_api_authorize_redirect`, `test_4_api_callback_success` |

## 17. Test Strategy
- Unit tests for `GitHubAuthManager` (`tests/unit/test_github_auth.py`).
- Integration tests for FastAPI endpoints (`tests/integration/test_github_api_routes.py`).

## 18. Test Results
45 passed, 2 skipped across test suite.
- `test_github_auth.py`: 14 passed.
- `test_github_vault.py`: 12 passed.
- `test_github_client.py`: 11 passed.
- `test_github_api_routes.py`: 8 passed.

## 19. Live Test Status
Skipped by default in automated testing; live read-only lookup previously verified in 14C.

## 20. Files Created
- `accessifix-engine/engine/github/auth.py`
- `accessifix-engine/engine/api/github.py`
- `accessifix-engine/tests/unit/test_github_auth.py`
- `accessifix-engine/tests/integration/test_github_api_routes.py`

## 21. Files Modified
- `accessifix-engine/engine/github/config.py` (Added OAuth configuration)
- `accessifix-engine/engine/github/exceptions.py` (Added typed OAuth exceptions)
- `accessifix-engine/engine/github/__init__.py` (Exported auth manager and exceptions)
- `accessifix-engine/engine/api/app.py` (Mounted `github_router`)
- `docs/AI_CONTEXT/CURRENT_STATE.md`

## 22. Files Intentionally Unchanged
- `accessifix-engine/engine/orchestrator/*`
- `accessifix-engine/engine/repository/*`
- `accessifix-engine/engine/ai/*`
- `accessifix-engine/engine/sandbox/*`
- `landing-page-v2/*`

## 23. Documentation Updated
- `docs/AI_CONTEXT/14D-github-authentication.md` (Created)
- `docs/AI_CONTEXT/CURRENT_STATE.md` (Updated)

## 24. Proven
- GitHub OAuth authorization URL generation with cryptographic CSRF state.
- Single-use state consumption and TTL expiration.
- Server-side code exchange and user identity lookup.
- Encrypted token storage in `TokenVault`.
- Connection status and disconnect API endpoints.

## 25. Proven Only in Tests
- FastAPI route interactions using mock GitHub OAuth exchange and identity responses.

## 26. Unproven
- Real remote branch creation, git push, and Pull Request opening.

## 27. Known Limitations
- Session connections stored in-memory; database persistence will be integrated in future phases.

## 28. Exactly ONE Recommended Next Micro-Step
**Micro-Step 14E — GitHub Branch, Commit & Pull Request Publishing Pipeline**: Implement `GitHubPublisher` in `engine/github/publisher.py` to create remote Git branches (`accessifix/fix-...`), push verified patch diffs, and open GitHub Pull Requests when `RemediationReport.final_status == "VERIFIED"`, with commit SHA integrity verification and idempotent execution.
