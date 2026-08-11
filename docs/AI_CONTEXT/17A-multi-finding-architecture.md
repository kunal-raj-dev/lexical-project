# ACCESSIFIX — MICRO-STEP 17A ARCHITECTURE REPORT
# Multi-Finding Workflow Architecture & Safety Contract
**STATUS:** DESIGN COMPLETE & APPROVED (DESIGN-ONLY — NO IMPLEMENTATION)
**Date:** August 11, 2026 | **Author:** Senior Principal Architect & Core Security Lead

---

## 1. Executive Summary
AccessiFix has proven its end-to-end single-finding pipeline: runtime Playwright+Axe scanning ➔ root-cause clustering ➔ TSX AST mapping ➔ AI patch proposal ➔ deterministic AST validation ➔ sandbox re-scan ➔ verified `RemediationReport` ➔ interactive verified diff ➔ live GitHub Pull Request creation.

The next major capability is coordinating **multiple accessibility findings** discovered during a runtime scan. 
This document defines the **Multi-Finding Workflow Architecture, Safety Contract, Queue State Machine, and Snapshot Evolution Model**.

> [!IMPORTANT]
> **Fundamental Invariant**: This architecture **does not introduce multi-file patching** or weaken existing safety gates. Each individual finding attempt is executed as an isolated, single-file, independently verified `RemediationJob`. The queue is an **orchestrator and observer**; it **never becomes a verification authority**.

---

## 2. Current Single-Finding Architecture vs Multi-Finding Architecture

```
Current Single-Finding Architecture (Phases 1–16):
Finding (1) ➔ RemediationWorkflow (1) ➔ PatchCandidate (1) ➔ PatchValidator (1) ➔ Sandbox (1) ➔ RemediationReport (1) ➔ GitHub PR (1)

Target Multi-Finding Architecture (Phase 17):
Runtime Scan (Axe-core)
      ↓
FindingSet (N raw findings)
      ↓
Root-Cause Clustering Engine
      ↓
Deduplicated Canonical Findings (K clusters)
      ↓
Deterministic Priority Ordering
      ↓
RemediationQueue (queue_id)
      ├── [Job #1] ➔ MasterOrchestrator ➔ PatchValidator ➔ Sandbox ➔ RemediationReport #1 (VERIFIED)
      │      ↓ (Working snapshot updated)
      ├── [Job #2] ➔ AST Re-mapped ➔ MasterOrchestrator ➔ Sandbox ➔ RemediationReport #2 (VERIFIED)
      │      ↓ (Working snapshot updated)
      └── [Job #3] ➔ MasterOrchestrator ➔ PatchValidator ➔ Sandbox ➔ RemediationReport #3 (NOT_VERIFIED / SKIPPED)
      ↓
RemediationBatchReport (Aggregate evidence referencing individual RemediationReports)
      ↓
Controlled GitHub Publication Gateway
```

---

## 3. The New Unit of Work: Distinctions
To eliminate architectural ambiguity, we define four distinct concepts:

1. **Scan (`RuntimeScan`)**: The raw output of Playwright + Axe-core running against a target URL, producing a collection of raw accessibility violation nodes.
2. **Finding (`Finding` / `Cluster`)**: An identified, deduplicated accessibility rule violation located in a specific component or selector.
3. **RemediationJob (`RemediationJob`)**: A single attempt to fix a specific `Finding` in a specific file. Owns its own `workflow_id`, telemetry stream, and sandbox run.
4. **RemediationReport (`RemediationReport`)**: The authoritative, deterministic evidence produced after a `RemediationJob` completes. Only `report.final_status` determines verification.

---

## 4. Finding Model & Finding Lifecycle

### 4.1 Schema
```ts
interface CanonicalFinding {
  finding_id: string;              // Deterministic ID: f_<hash(rule, selector, file)>
  rule_id: string;                 // e.g. "image-alt", "button-name"
  category: "accessibility" | "seo" | "performance";
  severity: "critical" | "serious" | "moderate" | "minor";
  title: string;
  description: string;
  selectors: string[];
  html_snippets: string[];
  instance_count: number;
  source_file?: string;
  source_component?: string;
  status: FindingStatus;
  remediation_workflow_id?: string;
  report_id?: string;
}
```

### 4.2 Finding Status Vocabulary & State Transitions
- `DISCOVERED`: Discovered during runtime scan; pending queue assignment.
- `QUEUED`: Enqueued in an active `RemediationQueue`.
- `RUNNING`: Currently undergoing remediation by `MasterOrchestrator`.
- `VERIFIED`: Sandbox re-scan confirmed 0 violations for this rule.
- `NOT_VERIFIED`: Patch failed deterministic validation or sandbox re-scan.
- `SKIPPED`: Intentionally skipped due to upstream conflict or user exclusion.
- `BLOCKED`: Blocked because an earlier patch modified the same lines with unresolved conflicts.

```mermaid
stateDiagram-v2
    [*] --> DISCOVERED
    DISCOVERED --> QUEUED
    QUEUED --> RUNNING
    RUNNING --> VERIFIED
    RUNNING --> NOT_VERIFIED
    QUEUED --> SKIPPED: User Skip or Policy
    QUEUED --> BLOCKED: Conflicting Patch
    RUNNING --> BLOCKED: AST Collision
```

---

## 5. Finding Deduplication & Deterministic Identity
Axe-core frequently flags 20 identical `<img>` tags on a page that all originate from a single React loop in `ProductCard.tsx`. Treating these as 20 separate remediation jobs would corrupt the repository.

### Deduplication Strategy:
1. **Rule ID**: `finding.rule_id`
2. **Normalized Selector**: Strip dynamic pseudo-selectors and IDs (`.product-card img` instead of `#item-94821 > img`)
3. **AST Component Fingerprint**: When source mapping is available, group by `(file_path, component_name, jsx_element_type)`.
4. **Deterministic Cluster Key**:
   $$\text{ClusterKey} = \text{SHA256}(\text{rule\_id} + \text{normalized\_selector} + \text{component\_name})$$

---

## 6. Deterministic Finding Prioritization
The order of remediation in a queue must be **strictly deterministic** (never decided by an LLM).

### Priority Hierarchy:
1. **Severity Rank**:
   - `critical` (Rank 0)
   - `serious` (Rank 1)
   - `moderate` (Rank 2)
   - `minor` (Rank 3)
2. **Instance Count**: Higher occurrence count prioritized first (fixes high-impact components first).
3. **Deterministic Tie-Breaker**: Lexicographical sort on `rule_id`, followed by `target_selector`.

---

## 7. Remediation Queue Model & Queue Lifecycle

### 7.1 Schema
```ts
interface RemediationQueue {
  queue_id: string;               // UUID
  repository_url: string;
  base_commit_sha: string;        // Starting git commit SHA
  current_working_sha: string;    // Evolving SHA / snapshot ref
  findings: CanonicalFinding[];
  current_index: number;
  total_findings: number;
  verified_count: number;
  failed_count: number;
  skipped_count: number;
  status: QueueStatus;
  created_at: string;
  started_at?: string;
  completed_at?: string;
  reports: Record<string, string>; // finding_id -> workflow_id
}
```

### 7.2 Queue Status Vocabulary
- `CREATED`: Queue initialized with findings.
- `RUNNING`: Actively processing `RemediationJobs` sequentially.
- `COMPLETED`: All findings processed (one or more verified).
- `FAILED`: Queue aborted due to system error or sandbox startup failure.
- `CANCELLED`: Explicitly cancelled by developer between jobs.

---

## 8. Sequential Execution vs Parallel Execution Analysis

| Dimension | Sequential Execution (SELECTED) | Parallel Execution (REJECTED) |
| :--- | :--- | :--- |
| **Snapshot Integrity** | **Safe**: Working tree evolves linearly. | **High Risk**: Multiple jobs mutate working tree concurrently. |
| **AST Source Mapping** | **Accurate**: Line offsets recomputed after each patch. | **Stale**: Jobs operate on outdated line numbers. |
| **Sandbox Resource Cost** | **Controlled**: 1 Vite + Playwright sandbox instance. | **Heavy**: N simultaneous node processes exhaust memory. |
| **Merge Conflicts** | **Deterministic**: Conflicts caught before next patch starts. | **Complex**: Requires multi-way 3-way git merging. |
| **GitHub Publication** | **Linear**: Produces a clean cumulative commit history. | **Fragmented**: Produces conflicting branches. |

**Architectural Decision**: **`MAX_CONCURRENT_REMEDIATIONS = 1`**. All multi-finding queues execute sequentially.

---

## 9. Base SHA & Snapshot Evolution Strategy (TOCTOU & Cumulative Patching)

### The Evolving Snapshot Model
When a queue runs:
1. **Initial Acquisition**: Clone repo at remote `base_commit_sha` (e.g. `SHA_0`).
2. **Job #1**:
   - Executes against `SHA_0`.
   - Produces `VerifiedPatch_1`.
   - Applies `VerifiedPatch_1` to create internal working snapshot `SNAPSHOT_1`.
3. **Job #2**:
   - Source Intelligence inspects `SNAPSHOT_1` (recomputing AST lines to prevent stale line number errors).
   - Generates patch against `SNAPSHOT_1`.
   - Validates & verifies in sandbox.
   - Applies `VerifiedPatch_2` to create `SNAPSHOT_2`.
4. **On Job Failure**:
   - If Job #3 fails, its unverified changes are **discarded**.
   - Working snapshot remains at `SNAPSHOT_2`.
   - Queue proceeds to Job #4.

---

## 10. Patch Conflict Detection & Same-File Findings

### 10.1 Conflict Detection Rules
Before generating or validating a patch for Finding $N+1$:
1. **Overlap Check**: Does the target AST node or line range $[L_{start}, L_{end}]$ intersect with any lines modified by an earlier patch in the same queue?
2. **AST Re-Parse Check**: If `file_path` was modified by an earlier patch, re-parse the TSX AST on the updated file. If the target JSX element cannot be uniquely identified, mark Finding $N+1$ as `BLOCKED_BY_AST_SHIFT`.
3. **Never Silently Merge**: The AI is **never** permitted to guess conflict resolutions. If a collision occurs, Finding $N+1$ is marked `BLOCKED` and Finding $1..N$ remain verified and publishable.

---

## 11. Failure Semantics & Continuation Policy

### Standard Policy: `CONTINUE_ON_INDEPENDENT_FAILURES`
- If Finding #1 is `VERIFIED` and Finding #2 is `NOT_VERIFIED`:
  - Finding #2 changes are cleanly reverted from the sandbox.
  - Finding #3 (if in an independent file or non-conflicting node) **continues**.
  - Finding #4 (if structurally dependent on Finding #2) is marked `SKIPPED`.
- **Aggregate Status**:
  - `ALL_VERIFIED`: 100% of non-skipped findings verified.
  - `PARTIALLY_VERIFIED`: $\ge 1$ finding verified, $\ge 1$ failed/skipped.
  - `NONE_VERIFIED`: 0 findings verified.

---

## 12. Retry Semantics
1. **No Blind Stale Reuse**: A retried finding must **never** reuse a previously rejected patch candidate.
2. **New Remediation Job**: Every retry allocates a new `workflow_id` and fresh telemetry sequence.
3. **Maximum Retry Limit**: `MAX_RETRIES_PER_FINDING = 1` per queue execution.

---

## 13. Telemetry Hierarchy: Queue vs Remediation Stream

```text
EventBus (Queue & Workflow Coordination)
  ├── Queue Channel: queue_id (Emits QUEUE_STARTED, FINDING_TRANSITION, QUEUE_COMPLETED)
  └── Remediation Channels: workflow_id_1, workflow_id_2, ... (Emit 7-stage telemetry)
```

- When the frontend connects to `GET /api/v1/queues/{queue_id}/events`:
  - It receives high-level queue transitions (`Finding 1/5 Started`, `Finding 1/5 Verified`, `Finding 2/5 Started`).
  - It can subscribe to the child `workflow_id` stream to view fine-grained AST and sandbox logs inside `TelemetryTerminal`.

---

## 14. Report Aggregation: `RemediationBatchReport`
The authoritative `RemediationReport` schema remains unchanged. A higher-level container aggregates results:

```ts
interface RemediationBatchReport {
  batch_id: string;
  queue_id: string;
  repository: string;
  base_commit_sha: string;
  aggregate_status: "ALL_VERIFIED" | "PARTIALLY_VERIFIED" | "NONE_VERIFIED" | "FAILED";
  total_findings: number;
  verified_count: number;
  failed_count: number;
  findings: CanonicalFinding[];
  reports: Record<string, RemediationReport>; // Map finding_id -> Authoritative RemediationReport
  created_at: string;
  completed_at: string;
}
```

---

## 15. GitHub Publication Strategy for Multiple Findings

### Three Models Evaluated:
1. **Model A (One PR per verified finding)**: Safe, but creates PR spam (5 findings = 5 PRs).
2. **Model B (One cumulative PR containing all verified patches)**: Clean git history (1 branch, 1 PR with N sequential commits or 1 squashed commit).
3. **Model C (User-selected checkbox PR)**: Developer selects which verified fixes to include in the PR.

### Architectural Decision:
- **Default for Phase 17**: **Model B (Single Cumulative PR for all Verified Patches)**.
  - Only commits that passed independent sandbox verification are included on the publication branch.
  - If 3 of 5 findings are `VERIFIED`, the PR includes exactly those 3 verified fixes.
  - Base SHA TOCTOU checks and patch fingerprints are validated for all included commits.

---

## 16. Security Model & Invariant Enforcements
1. **Single-File Boundary**: Each individual `RemediationJob` is strictly restricted to modifying **one file** (`allowed_files.length === 1`).
2. **Deterministic Pre-Commit Check**: Before opening a cumulative GitHub PR, the final working tree is deterministically checked against the git diff to ensure zero unintended files were modified.
3. **Secret Redaction**: Queue logs and batch reports pass through `sanitize_metadata()` and `sanitize_text()`.
4. **Authority Hierarchy**:
   $$\text{AI Proposes} \rightarrow \text{PatchValidator Validates} \rightarrow \text{Sandbox Verifies} \rightarrow \text{RemediationReport Decides} \rightarrow \text{GitHub Publishes}$$
   The Queue is strictly an orchestrator and observer.

---

## 17. Concurrency & Cancellation
- **Concurrency**: Hard cap of `1` active job per repository workspace.
- **Cancellation**: Permitted between job boundaries. If a user hits "Cancel", the currently active sandbox run completes cleanly, unverified changes are wiped, and remaining queued findings transition to `CANCELLED`.

---

## 18. Frontend Information Architecture (Phase 17 Target)

```text
+-----------------------------------------------------------------------------------+
|  AccessiFix Batch Remediation Dashboard                                           |
|  Repository: cipher-team-1007/fitness-x | Base: main (b9be67d)                    |
+-----------------------------------------------------------------------------------+
|  QUEUE PROGRESS: 3 of 5 Processed (60%) [=============>       ]                   |
+-----------------------------------------------------------------------------------+
|  FINDINGS LIST (Ordered by Severity)                                              |
|  [✓] 1. Missing image alt text  (ProductCard.tsx:14)   ➔ VERIFIED  [View Diff]    |
|  [✓] 2. Button lacks accessible name (Header.tsx:32)   ➔ VERIFIED  [View Diff]    |
|  [⚡] 3. Form input missing label (Input.tsx:45)        ➔ RUNNING (Stage 5/7)      |
|  [ ] 4. Link has no discernible text (Footer.tsx:12)   ➔ QUEUED                   |
|  [ ] 5. Insufficient color contrast (Banner.tsx:8)     ➔ QUEUED                   |
+-----------------------------------------------------------------------------------+
|  ACTIVE TELEMETRY TERMINAL (Job #3 / Input.tsx)                                   |
|  [17:10:02] [STAGE_STARTED] AST validation in progress...                         |
+-----------------------------------------------------------------------------------+
|  GITHUB PUBLICATION GATEWAY                                                       |
|  [ Open Cumulative Pull Request with 2 Verified Fixes (PR #2) ↗ ]                 |
+-----------------------------------------------------------------------------------+
```

---

## 19. Risks & Mitigations

| Risk | Impact | Mitigation Strategy |
| :--- | :--- | :--- |
| **AST Drift across patches** | High | Re-parse AST and recompute line ranges on updated snapshot before each job starts. |
| **Sandbox Port Contention** | Medium | Single worker execution (`MAX_CONCURRENT_REMEDIATIONS = 1`) ensures port 5173 / sandbox isolation is never contested. |
| **Stale Base SHA on Remote** | Medium | Existing TOCTOU base commit verification checks remote head before publishing final batch PR. |
| **Partial Failure Frustration** | Low | Cumulative PR publishes all verified patches while highlighting failed findings for manual review. |

---

## 20. Classification of Truth

- **PROVEN**: Single-finding remediation pipeline, deterministic AST validation, sandbox re-scanning, GitHub single-PR publication, and SSE telemetry streaming.
- **DESIGNED**: Multi-finding queue state machine, snapshot evolution model, AST line drift detection, cumulative PR publication gateway, and batch report contract.
- **UNPROVEN**: Multi-finding queue execution under live Next.js / TypeScript repository load.

---

## 21. Exactly ONE Recommended Next Micro-Step
**Micro-Step 17B — Backend Multi-Finding Queue & Snapshot Evolution Engine**: Implement `engine/queue/models.py`, `engine/queue/remediation_queue.py`, and cumulative snapshot management in `accessifix-engine/`.
