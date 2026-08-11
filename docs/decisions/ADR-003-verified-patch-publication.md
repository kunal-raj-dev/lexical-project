# ADR-003: Verified Patch Publication Contract & Safety Boundaries

## Status
Accepted (Design Phase)

## Context
AccessiFix generates and validates accessibility patches in an isolated sandbox. The next step is publishing verified patches to remote GitHub repositories as automated Pull Requests. Modifying user repositories carries significant security risks (unverified code publication, patch substitution, race conditions, and repository corruption). We must define the immutable publication contract, authority boundaries, and cryptographic verification rules.

## Decision

1. **Strict Authority Boundary**:
   - `GitHubPublisher` is purely a publication and delivery channel.
   - It cannot generate code, invoke LLMs, or declare remediations verified.
   - It ONLY accepts remediations whose authoritative backend `final_status` is `VERIFIED`.

2. **Cryptographic Patch Fingerprinting**:
   - A deterministic SHA-256 fingerprint is computed:
     `SHA-256("v1:" + repo + ":" + base_commit_sha + ":" + canonicalize_diff(unified_diff))`
   - The publisher recomputes and verifies the fingerprint before touching any remote Git ref. Mismatches halt execution immediately (`INVALID_PATCH_FINGERPRINT`).

3. **Mandatory Base Commit Integrity (TOCTOU Defense)**:
   - Before branch creation or commit pushing, the publisher queries the remote target branch HEAD.
   - If the remote HEAD commit SHA does not match `verified_base_commit_sha`, publication is rejected with `BASE_COMMIT_STALE`. No stale patches will be pushed over advancing branches.

4. **Zero-Secret Commit & PR Contract**:
   - Commits and Pull Requests contain structured verification evidence (Rule ID, selector, validation checks, before/after runtime verification).
   - Commits and PRs MUST NEVER contain OAuth tokens, encryption keys, internal server file paths (`/tmp/...`), or LLM prompts.

5. **Publication Idempotency**:
   - Tracked by `remediation_id`. Repeated publication requests return the existing Pull Request URL rather than creating duplicate branches or PRs.

## Consequences
- **Positive**: Zero risk of pushing unverified or tampered patches to developer repositories.
- **Positive**: Full protection against Time-of-Check to Time-of-Use (TOCTOU) race conditions on target repositories.
- **Positive**: Clean, auditable, and transparent Pull Requests that developers can review with confidence.
- **Limitations**: Requires developers to re-run verification if their default branch advances before they click "Open Pull Request".
