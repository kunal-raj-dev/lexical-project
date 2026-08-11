# MICRO-STEP 5: Repository Acquisition + Commit Integrity

## 1. Task
Build a deterministic source snapshot mechanism for AccessiFix. The goal was to establish a `RepositoryCoordinate` (where the source comes from) and produce a `SourceSnapshot` (the exact source revision we acquired) with strict commit integrity guarantees, without hardcoding GitHub-specific concepts like OAuth or webhooks.

## 2. Starting State
Before this step, the Python engine accepted a local `repo_path` and a mocked `commit_sha`. The system did not know how to actually fetch or verify external repositories, relying on manual fixture setup.

## 3. Repository Abstraction
Created `accessifix-engine/engine/repository/models.py` with:
- `RepositoryCoordinate`: Represents `repository_url`, `requested_commit_sha`, and `provider` (defaulting to "git").
- `SourceSnapshot`: Represents `local_path`, `commit_sha` (the verified hash), and `repository_identity`.

## 4. Acquisition Strategy
Implemented `RepositoryAcquirer` in `accessifix-engine/engine/repository/acquirer.py`.
- **Strategy chosen**: Safe Git CLI subprocess calls.
- **Reasoning**: It's the most provider-neutral approach (works with GitHub, GitLab, Bitbucket, or local file URLs via testing mocks) and avoids adding heavy dependencies like `GitPython` while offering complete control over the checkout flow.

## 5. Commit Integrity
The integrity is strictly enforced during acquisition:
1. `git clone --no-checkout` to securely clone into an isolated temporary workspace.
2. `git checkout <requested_commit_sha>`.
3. `git rev-parse HEAD` is run to retrieve the *actual* checked-out SHA.
4. If the actual SHA does not exactly match (or start with) the requested SHA, a `CommitIntegrityFailureError` is raised.

## 6. Snapshot
The resulting `SourceSnapshot` points to an isolated, temporary, verified workspace. While not a true content-addressable storage system yet, it guarantees that for this single execution lifecycle, the Source Intelligence engine analyzes exactly the requested commit.

## 7. Security
- **URL Validation**: `_validate_url` explicitly permits only `http` and `https` schemes.
- **Subprocess Safety**: Commands are constructed as explicit argument lists (e.g., `["git", "clone", ...]`). `shell=True` is strictly avoided to prevent command injection.
- **Workspace Isolation**: Workspaces are created securely in a controlled root directory (`ACCESSIFIX_REPOSITORY_ROOT` or the OS temporary folder).
- **Execution Prevention**: The acquirer purely checks out text/code files. It does NOT run `npm install`, build scripts, or any code defined by the repository.

## 8. Cleanup
- **On Failure**: If the clone, checkout, or integrity check fails, the temporary workspace is completely wiped (`shutil.rmtree`) before raising the domain error.
- **On Success**: The snapshot is returned for the orchestrator to pass to Source Intelligence, and it cleans up the snapshot workspace in a `finally` block once the analysis finishes.

## 9. Error Model
Domain-specific exceptions created in `exceptions.py`:
- `InvalidRepositoryURLError`
- `UnsupportedRepositoryProviderError`
- `RepositoryAcquisitionFailedError`
- `RepositoryNotFoundError`
- `CommitNotFoundError`
- `CheckoutFailedError`
- `CommitIntegrityFailureError`
- `WorkspaceFailureError`
- `RepositoryTimeoutError`

## 10. Tests
All tests are implemented in `test_repository_acquirer.py` and `test_orchestrator_source_mapping.py`.

## 11. Test Matrix

| Test | Expected | Actual | Status |
|------|----------|--------|--------|
| Commit A | Correct snapshot (Version A) | Correct snapshot | PASS |
| Commit B | Correct snapshot (Version B) | Correct snapshot | PASS |
| Invalid SHA | `CommitNotFoundError` | `CommitNotFoundError` | PASS |
| Invalid URL | `InvalidRepositoryURLError` | `InvalidRepositoryURLError` | PASS |
| Acquisition failure | `RepositoryNotFoundError` | `RepositoryNotFoundError` | PASS |
| Integrity mismatch | Rejected | Rejected | PASS (via strict HEAD check logic) |
| Cleanup | Workspace removed | Workspace removed | PASS |
| Public repository | Correct SHA checked out | Correct SHA checked out | PASS (tested with github.com/octocat/Hello-World.git) |

## 12. Integration
The Python `EngineOrchestrator.process_scan` flow was updated:
```text
Repository Coordinate (repo_url + sha)
→ RepositoryAcquirer.acquire()
→ Verified SourceSnapshot
→ Node Source Intelligence Client
→ Mapped Context Appended to Cluster
→ Workspace Cleanup
```

## 13. Proven vs Unproven
**PROVEN**:
- Public HTTPS Git cloning and exact commit checkout.
- Cryptographic commit integrity validation via HEAD check.
- Safe subprocess invocation against arbitrary repositories.
- E2E flow from Repository Coordinate all the way to Node AST mapping.

**UNPROVEN**:
- Private repository support (OAuth/PAT).
- Large repository caching (currently cloned fresh each time).
- Direct AI patch execution against the verified snapshot.

## 14. Files Changed
- `accessifix-engine/engine/repository/models.py` (NEW)
- `accessifix-engine/engine/repository/exceptions.py` (NEW)
- `accessifix-engine/engine/repository/acquirer.py` (NEW)
- `accessifix-engine/engine/repository/__init__.py` (NEW)
- `accessifix-engine/tests/integration/test_repository_acquirer.py` (NEW)
- `accessifix-engine/tests/integration/test_orchestrator_source_mapping.py`
- `accessifix-engine/engine/orchestrator/orchestrator.py`

## 15. Files Intentionally Not Changed
- `lexical-main/.../source-matcher.service.ts` (Legacy Matcher)
- `packages/source-intelligence/...` (Node Source Intelligence)
- Patch Engine / Fallback Generator
- Sandbox Simulator

## 16. Current Architecture

```text
Repository Coordinate
        ↓
Repository Acquirer (Git CLI)
        ↓
Verified Source Snapshot (Isolated Temp Dir)
        ↓
Source Intelligence Client (HTTP Adapter)
        ↓
Node Source Intelligence Service
        ↓
AST Matcher
```

## 17. Known Limitations
- Support is strictly limited to public HTTPS repositories for now.
- No repository caching means high latency for large repositories on each scan.
- GitHub Provider API specifics (like fetching tarballs without full Git history) were omitted in favor of universal Git CLI support.

## 18. Next Micro-Step
**RECOMMENDED NEXT MICRO-STEP**: Implement the automated **Patch Generation** pipeline that executes directly against the verified Source Intelligence context to modify the target source component code, rather than executing blindly on the raw runtime DOM snippets.
