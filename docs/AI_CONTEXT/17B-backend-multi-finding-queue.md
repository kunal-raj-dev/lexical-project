# ACCESSIFIX — MICRO-STEP 17B
# BACKEND MULTI-FINDING QUEUE & SNAPSHOT EVOLUTION ENGINE REPORT

---

## 1. Executive Summary
Micro-Step 17B implemented the backend sequential multi-finding queue orchestration layer, deterministic deduplication and priority ordering, cumulative working snapshot evolution engine, atomic reversion on failed verification, and AST line drift protection.

The implementation preserves the single-finding remediation pipeline as the authoritative execution engine:
`AI Proposes` ➔ `Deterministic Validation` ➔ `Sandbox Verification` ➔ `Authoritative RemediationReport` ➔ `Queue Snapshot Evolution` ➔ `Future GitHub Publication`.

---

## 2. Architecture Implemented

```
Raw Runtime Findings
        ↓
ClusterEngine (Deduplication & Grouping)
        ↓
Canonical FindingSet (Deterministic Priority Sort: Critical > Serious > Moderate > Minor)
        ↓
RemediationQueue (queue_id, base_commit_sha, current_working_sha)
        ↓
[Sequential Loop: MAX_CONCURRENT_REMEDIATIONS = 1]
        ↓
Finding #1: DISCOVERED ➔ QUEUED ➔ RUNNING
        ↓
AST Line Drift Re-mapping (SourceIntelligenceClient on Snapshot SHA_0)
        ↓
MasterOrchestrator.run_remediation_workflow(finding, snapshot=SHA_0)
        ↓
Authoritative RemediationReport
        ↓
   ┌────────────────────────────────────────┐
   │ Final Status == "VERIFIED"?            │
   └────────────────────────────────────────┘
          /                                \
        YES                                 NO
         ↓                                  ↓
Apply Patch to Working Tree        Atomic Reversion (git reset --hard)
Single-File Safety Check           Retry Policy (Fresh workflow_id if attempts < 1)
Advance current_working_sha (SHA_1) If retry fails: mark NOT_VERIFIED
Mark Finding VERIFIED              Increment failed_count
Increment verified_count           Preserve working tree at SHA_0
         │                                  │
         └───────────────┬──────────────────┘
                         ↓
Finding #2: Re-evaluates AST Mapping against CURRENT Working Snapshot (SHA_1 or SHA_0)
                         ↓
                 (Repeat for all findings)
                         ↓
             RemediationBatchReport
       (Aggregates individual reports & metrics)
```

---

## 3. Finding Model
Location: `accessifix-engine/engine/queue/models.py`

### Enums & Statuses
- `FindingStatus`: `DISCOVERED`, `QUEUED`, `RUNNING`, `VERIFIED`, `NOT_VERIFIED`, `SKIPPED`, `BLOCKED`
- `QueueStatus`: `CREATED`, `RUNNING`, `COMPLETED`, `FAILED`, `CANCELLED`
- `BatchStatus`: `ALL_VERIFIED`, `PARTIALLY_VERIFIED`, `NONE_VERIFIED`, `FAILED`, `CANCELLED`

### Schema: `CanonicalFinding`
- `finding_id`: str (Deterministic/UUID key)
- `rule_id`: str (e.g., `image-alt`, `button-name`)
- `category`: str (default `accessibility`)
- `severity`: str (`critical`, `serious`, `moderate`, `minor`)
- `title`: str
- `description`: str
- `selectors`: List[str]
- `html_snippets`: List[str]
- `instance_count`: int
- `source_file`: Optional[str]
- `source_component`: Optional[str]
- `status`: FindingStatus
- `retry_count`: int
- `remediation_workflow_id`: Optional[str]
- `report_id`: Optional[str]
- `error_message`: Optional[str]
- `block_reason`: Optional[str]

---

## 4. Queue State Machine & Engine
Location: `accessifix-engine/engine/queue/remediation_queue.py`

### Deterministic Priority Ordering
Findings are deterministically ordered using:
1. **Severity Rank**: `critical` (0) > `serious` (1) > `moderate` (2) > `minor` (3)
2. **Occurrence Count**: Highest `instance_count` first
3. **Lexicographical Tie-breaker**: `rule_id`, then selector

### Concurrency Constraint
Strictly enforced: `MAX_CONCURRENT_REMEDIATIONS = 1` via `asyncio.Lock()` and single-worker sequential iteration.

---

## 5. Snapshot Evolution Engine
Location: `accessifix-engine/engine/queue/snapshot.py`

`SnapshotManager` manages the lifetime and evolution of the working git repository:
1. **Initialization**: Clones/checks out the repository at `base_commit_sha` (`SHA_0`).
2. **Verified Patch Application**:
   - Writes candidate unified diff to temporary patch file.
   - Applies with `git apply --ignore-whitespace --ignore-space-change`.
   - Checks `git diff --name-only` to guarantee only the single intended target file was modified.
   - Commits locally on working tree to advance `current_working_sha` (`SHA_1`).
3. **Atomic Reversion**:
   - When an unverified, failed, or aborted attempt occurs, runs `git reset --hard HEAD` and `git clean -fd`.
   - Completely removes dirty files or untracked changes, leaving the working tree identical to the last verified commit.
4. **Cleanup**: Clean workspace teardown after queue completion.

---

## 6. AST Line Drift & Conflict Protection
- Prior to executing each finding, `SourceIntelligenceClient.map_source(...)` is invoked against the **current working snapshot path**.
- If previous patches shifted line numbers, AST re-parsing recalculates the exact component start/end lines.
- If the target node cannot be uniquely matched (`AMBIGUOUS`) or is missing (`NOT_FOUND`), the finding is marked `BLOCKED` with reason `AST source mapping unresolved`, changes are rolled back, and the queue continues to independent findings.
- The AI is never permitted to guess or hallucinate shifted line coordinates.

---

## 7. Retry Behavior
- `MAX_RETRIES_PER_FINDING = 1`
- If attempt #1 fails verification in the sandbox, `SnapshotManager` rolls back the working tree.
- Attempt #2 generates a **fresh `workflow_id`**, triggers fresh AST source mapping, and requests a new patch from the generator.
- Rejected patch diffs are never reused.

---

## 8. Failure & Cancellation Behavior
- `CONTINUE_ON_INDEPENDENT_FAILURES`: A failure on finding #2 does not cancel independent findings #3 or #4. The batch report reflects `PARTIALLY_VERIFIED`.
- Cancellation is checked cleanly between job boundaries (`queue.status == QueueStatus.CANCELLED`).
- Remaining findings are marked `SKIPPED`, and the working tree remains at the last verified snapshot.

---

## 9. Batch Report
Location: `accessifix-engine/engine/queue/models.py`

`RemediationBatchReport` aggregates:
- `batch_id`, `queue_id`, `repository`, `base_commit_sha`, `final_working_sha`
- `aggregate_status` (`ALL_VERIFIED`, `PARTIALLY_VERIFIED`, `NONE_VERIFIED`, `FAILED`, `CANCELLED`)
- `total_findings`, `verified_count`, `failed_count`, `skipped_count`, `blocked_count`
- `findings`: List of `CanonicalFinding`
- `reports`: Map of `finding_id -> RemediationReport`

---

## 10. API Endpoints
Location: `accessifix-engine/engine/api/queues.py`

- `POST /api/v1/queues`: Creates and executes a multi-finding queue (synchronous or background async mode).
- `GET /api/v1/queues/{queue_id}`: Returns queue execution progress and batch report.

---

## 11. Security Verification
- **Single-File Safety**: Rejects any patch modifying multiple files with `SnapshotEvolutionError`.
- **No Token / Secret Exposure**: Sanitized logging, no tokens stored in queue models.
- **Working Tree Integrity**: Guaranteed by git rev-parse checks and hard resets.
- **Authority Preservation**: Verification authority remains strictly with `PatchValidator` and `SandboxExecutor`.

---

## 12. Verification & Test Results
- Unit Tests added:
  - `tests/unit/test_snapshot.py` (4 tests: initialization, single-file application, multi-file rejection, atomic rollback)
  - `tests/unit/test_remediation_queue.py` (3 tests: deduplication, deterministic priority ordering, empty findings)
- Integration Tests added:
  - `tests/integration/test_multi_finding_queue.py` (3 tests: all verified sequence, failure continuation & snapshot protection, AST line drift blocked)
  - `tests/integration/test_queues_api.py` (2 tests: 404 handling, async queue creation & status fetch)
- **Full Backend Regression Suite**:
  - `140 passed, 12 skipped, 0 failed` in 83.88s.

---

## 13. Status Matrix
- **Proven**: Sequential multi-finding queue execution, snapshot evolution, single-file boundary enforcement, atomic rollback on sandbox failure, AST line drift remapping, and failure continuation.
- **Test-Only**: Mocked multi-finding batches in unit and integration test fixtures.
- **Unproven**: Live multi-finding batch runs with cumulative GitHub PR creation on remote repositories.
- **Known Limitations**: Sequential execution time scales with $O(N \times T_{\text{sandbox}})$.

---

## 🧒 WHAT / WHY / HOW

### WHAT did we build in 17B?
We built the **Multi-Finding Queue Engine** and **Snapshot Manager** for AccessiFix. It takes a list of accessibility bugs, organizes them in order of importance (critical issues first), and fixes them one by one.

### WHY does each fix update the snapshot sequentially?
When Code Fix #1 adds new lines to a file (like adding `alt="Hero Image"`), line numbers lower down in that file change. If Code Fix #2 tried to use old line numbers, it would patch the wrong line! By applying Fix #1 to the working snapshot first and re-checking the code, Fix #2 always sees the exact, up-to-date line numbers.

### HOW does Atomic Rollback protect our code?
If Fix #3 fails testing in the real browser sandbox, the Snapshot Manager runs a clean reset (`git reset --hard`). It throws away the bad patch completely, keeping Fix #1 and Fix #2 safe and untouched.
