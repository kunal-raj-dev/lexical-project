# ACCESSIFIX — MICRO-STEP 15A DESIGN REPORT
# Remediation Event Contract & Telemetry Architecture

**STATUS:** DESIGN COMPLETE (STRICTLY ARCHITECTURAL SPECIFICATION — NO IMPLEMENTATION)
**Date:** August 11, 2026 | **Author:** Senior Technical Architect & Product Engineering Lead

---

## 1. Problem Statement

In the current AccessiFix implementation, the master remediation workflow (`POST /api/v1/remediations/workflow/run`) is **synchronous**. A complete run executes 8 discrete phases:
1. Git repository cloning & SHA verification
2. Root-cause clustering
3. TypeScript AST source mapping
4. Patch planning
5. AI patch generation via LLM
6. Deterministic AST syntax and safety validation
7. Sandbox environment startup (`npx vite`)
8. Playwright + Axe-core runtime re-scan & verification

This pipeline takes **15 to 30 seconds**. During this entire window, the React frontend displays a static loading spinner. If an issue occurs (e.g. source mapping ambiguous, syntax check failed, or sandbox startup timeout), the developer receives no intermediate feedback until the entire request fails.

---

## 2. Goals & Non-Goals

### Goals
- **Real-Time Transparency**: Stream live milestone progress events from `MasterOrchestrator` to the developer dashboard.
- **Deterministic Progress**: Provide clean, stage-based progress indicators (e.g. Stage 3 of 7) without artificial percentages.
- **Safe Failure Exposure**: Expose structured, user-friendly error codes (`SOURCE_MAPPING_AMBIGUOUS`, `VALIDATION_FAILED`, `SANDBOX_TIMEOUT`) without leaking internal server paths or secrets.
- **Network Resilience**: Support automatic client reconnection with sequence-based event replay.
- **Zero Authority Tampering**: Maintain the strict boundary where telemetry only observes execution and can never declare a patch verified or safe.

### Non-Goals (Out of Scope for Phase 15)
- Multi-tenant PostgreSQL database persistence (in-memory job state is sufficient for MVP).
- Distributed message brokers (no Redis, Celery, or RabbitMQ; lightweight in-process `asyncio.Queue` / EventBus suffices).
- Bi-directional interactive shell streaming (remediation is server-to-client).
- Modifying the existing 8-gate GitHub publication safety system.

---

## 3. SSE vs WebSockets Architectural Decision

| Criterion | Server-Sent Events (SSE) | WebSockets | Decision Factor |
| --- | --- | --- | --- |
| **Communication Flow** | Unidirectional (Server ➔ Client) | Full Duplex (Bidirectional) | Remediation telemetry is 100% server-to-client. SSE is purpose-built for this. |
| **Protocol & Framing** | Standard HTTP/1.1 or HTTP/2 (`text/event-stream`) | Custom WS protocol (`ws://` / `wss://`) | SSE passes seamlessly through corporate firewalls, reverse proxies, and CDN load balancers without custom proxy framing. |
| **Reconnection & Replay** | Built-in browser standard (`Last-Event-ID` header) | Manual client-side reconnection loop | Browser `EventSource` automatically handles backoff, reconnection, and passes `Last-Event-ID`. |
| **FastAPI Support** | Native async streaming (`StreamingResponse`) | Requires WebSocket connection manager & heartbeats | SSE integrates cleanly with FastAPI endpoints without persistent socket state overhead. |
| **Debugging & Observability** | Inspectable directly in browser Network tab as standard HTTP | Requires WebSocket frame inspection | Significantly easier developer debugging. |
| **Resource Overhead** | Lightweight HTTP connection closed upon terminal event | Persistent full-duplex socket | Lower server memory per connection. |

### 🏆 Architectural Decision: **Server-Sent Events (SSE)**
We select **SSE** as the primary streaming transport. In the future, if client-side cancellation is required, it will be executed via a standard `POST /api/v1/remediations/{workflow_id}/cancel` REST call rather than over-complicating telemetry with bidirectional WebSockets.

---

## 4. Remediation Authority Boundary

Telemetry is strictly an **observer**.

```
┌────────────────────────────────────────────────────────────────┐
│                       AUTHORITY MODEL                          │
│                                                                │
│  AI Gateway          ──▶ Proposes PatchCandidate (UNTRUSTED)   │
│  PatchValidator      ──▶ Validates AST & File Bounds (AUTHORITY)│
│  SandboxExecutor     ──▶ Verifies Runtime Fix (AUTHORITY)      │
│  RemediationReport   ──▶ Authoritative Verification Evidence   │
│  GitHubPublisher     ──▶ Delivers ONLY VERIFIED Reports        │
│                                                                │
│  TELEMETRY (SSE)     ──▶ Observes & Broadcasts Milestone Logs  │
│                          (CANNOT MUTATE OR VERIFY STATE)       │
└────────────────────────────────────────────────────────────────┘
```

---

## 5. Job Model (`RemediationJob`)

When a remediation run begins, an ephemeral `RemediationJob` is instantiated in the backend:

```python
class JobStatus(str, Enum):
    QUEUED = "QUEUED"
    RUNNING = "RUNNING"
    COMPLETED = "COMPLETED"
    FAILED = "FAILED"
    CANCELLED = "CANCELLED"

class RemediationJob(BaseModel):
    workflow_id: str                      # UUID4 unique identifier
    repository_url: str                   # Sanitized repo coordinate
    target_commit_sha: str                # 40-char verified base SHA
    target_rule_id: str                   # WCAG rule (e.g. 'image-alt')
    status: JobStatus = JobStatus.QUEUED  # Current lifecycle state
    current_stage: str = "INITIALIZING"   # Active execution stage
    stage_index: int = 0                  # 0 to 7
    total_stages: int = 7                 # Fixed stage count
    created_at: datetime                  # UTC timestamp
    started_at: Optional[datetime] = None
    completed_at: Optional[datetime] = None
    failure_stage: Optional[str] = None
    error_code: Optional[str] = None
    error_message: Optional[str] = None
    report_summary: Optional[Dict[str, Any]] = None # Populated on completion
```

---

## 6. Stage Model & Finite Event Vocabulary

### A. Controlled Stage Lifecycle (7 Distinct Stages)

```
[Stage 1/7] REPOSITORY_ACQUISITION  ──▶ Cloning & verifying base commit SHA
[Stage 2/7] ROOT_CAUSE_CLUSTERING   ──▶ Grouping identical runtime violations
[Stage 3/7] SOURCE_INTELLIGENCE     ──▶ Mapping finding to TSX AST component & lines
[Stage 4/7] PATCH_PLANNING          ──▶ Building bounded patch constraint plan
[Stage 5/7] PATCH_GENERATION        ──▶ Generating unified diff candidate via AI
[Stage 6/7] PATCH_VALIDATION        ──▶ Deterministic AST syntax & single-file check
[Stage 7/7] SANDBOX_VERIFICATION    ──▶ Starting sandbox & Axe-core runtime re-scan
```

### B. Finite Event Vocabulary (`event_type`)

We avoid creating dozens of ad-hoc events. Instead, we use a compact, structured vocabulary:

| `event_type` | When Emitted | Typical Payload Summary |
| --- | --- | --- |
| `WORKFLOW_QUEUED` | Job created | `workflow_id`, `repository_url`, `target_rule_id` |
| `WORKFLOW_STARTED`| Worker begins execution | `workflow_id`, `started_at` |
| `STAGE_STARTED` | A new stage begins | `stage`, `stage_index`, `message` |
| `STAGE_PROGRESS`| Milestone within a stage | `stage`, `message`, `metadata` (e.g. file mapped) |
| `STAGE_COMPLETED`| Stage finished successfully| `stage`, `stage_index`, `duration_ms` |
| `STAGE_FAILED` | Stage failed | `stage`, `error_code`, `error_message` |
| `WORKFLOW_COMPLETED`| Pipeline finished | `final_status` (`VERIFIED` or `NOT_VERIFIED`), `report_id` |
| `WORKFLOW_FAILED` | Pipeline aborted | `failure_stage`, `error_code`, `error_message` |

---

## 7. Canonical Event Schema (`RemediationEvent`)

Every SSE frame emitted conforms to this strict JSON schema:

```json
{
  "event_id": "evt-f8e1b2-004",
  "workflow_id": "7b82f0c1-3d4a-4c91-b6a2-9382104e129a",
  "sequence": 4,
  "timestamp": "2026-08-11T11:15:32.412Z",
  "event_type": "STAGE_STARTED",
  "stage": "SOURCE_INTELLIGENCE",
  "stage_index": 3,
  "total_stages": 7,
  "message": "Analyzing TypeScript AST to locate target component...",
  "metadata": {
    "target_selector": "img.product-hero",
    "rule_id": "image-alt"
  }
}
```

### Safe Subsystem Telemetry Guidelines

1. **AI Telemetry (Safe vs Unsafe)**:
   - **SAFE**: `"Generating patch candidate for ProductCard.tsx (lines 14-22)"`, `provider: "openai"`, `model: "gpt-4o-mini"`.
   - **FORBIDDEN**: Raw system prompt, full context dump, raw unparsed LLM output, API keys.
2. **Sandbox Telemetry (Safe vs Unsafe)**:
   - **SAFE**: `"Starting sandbox application on port 51234"`, `"Applying verified unified diff"`, `"Executing Playwright + Axe-core re-scan"`, `"Comparing Before (1 violation) vs After (0 violations)"`.
   - **FORBIDDEN**: Absolute local server paths (`/home/user/...` or `C:\Users\...`), raw subprocess environment variables, shell error dumps.
3. **GitHub Telemetry (Safe vs Unsafe)**:
   - **SAFE**: `"Target branch verified (main@b9be67d)"`, `"Creating branch accessifix/fix-image-alt-a7d9f3"`, `"Pull Request opened (#1)"`.
   - **FORBIDDEN**: Access tokens, OAuth client secrets, encryption keys.

---

## 8. Progress & Sequencing Model

### A. Progress Strategy
No fake percentage counters (e.g. "43% complete"). Progress is represented strictly by:
- **`stage_index`** (`1` through `7`)
- **`total_stages`** (`7`)
- **Percentage Formula**: `Math.round((completed_stages / 7) * 100)`

### B. Event Sequencing & Reconnection
1. **Sequence Numbers**: Every event has a monotonically increasing `sequence` integer (`1, 2, 3...`).
2. **Ring Buffer / Event Replay**: The backend maintains an in-memory ring buffer (last 50 events) per `workflow_id`.
3. **SSE Standard Reconnection**: When the client reconnects, the browser transmits the `Last-Event-ID` header (equal to the last received `sequence`). The backend replays missed events from the buffer before streaming live events.
4. **Terminal Persistence**: If a client connects after the job has already finished, the backend immediately replays the milestone history and sends the terminal `WORKFLOW_COMPLETED` or `WORKFLOW_FAILED` event.

---

## 9. API Contract Specification

### 1. Start Remediation Workflow (Async Initiation)
- **`POST /api/v1/remediations/workflow`**
- **Request Body**:
  ```json
  {
    "repository_url": "https://github.com/cipher-team-1007/fitness-x",
    "commit_sha": "b9be67d3416e7889e92404e1bc2a0248fc485c2c",
    "finding": {
      "rule_id": "image-alt",
      "description": "Images must have alternate text",
      "impact": "critical",
      "target_selector": "img.hero-image",
      "html_snippet": "<img src=\"/hero.png\" />"
    }
  }
  ```
- **Response** (`202 Accepted`):
  ```json
  {
    "workflow_id": "7b82f0c1-3d4a-4c91-b6a2-9382104e129a",
    "status": "QUEUED",
    "events_url": "/api/v1/remediations/7b82f0c1-3d4a-4c91-b6a2-9382104e129a/events",
    "status_url": "/api/v1/remediations/7b82f0c1-3d4a-4c91-b6a2-9382104e129a"
  }
  ```

### 2. Stream Live Remediation Events (SSE)
- **`GET /api/v1/remediations/{workflow_id}/events`**
- **Headers**: `Accept: text/event-stream`
- **Response**: Chunked SSE stream:
  ```text
  id: 1
  event: STAGE_STARTED
  data: {"sequence":1,"stage":"REPOSITORY_ACQUISITION","stage_index":1,"total_stages":7,"message":"Acquiring repository snapshot..."}

  id: 2
  event: STAGE_COMPLETED
  data: {"sequence":2,"stage":"REPOSITORY_ACQUISITION","stage_index":1,"total_stages":7,"message":"Base commit verified."}

  ...

  id: 8
  event: WORKFLOW_COMPLETED
  data: {"sequence":8,"stage":"COMPLETED","stage_index":7,"total_stages":7,"final_status":"VERIFIED","report_id":"7b82f0c1-3d4a-4c91-b6a2-9382104e129a"}
  ```

### 3. Get Workflow State & Report (Polling / Fallback)
- **`GET /api/v1/remediations/{workflow_id}`**
- **Response** (`200 OK`):
  ```json
  {
    "workflow_id": "7b82f0c1-3d4a-4c91-b6a2-9382104e129a",
    "status": "COMPLETED",
    "final_status": "VERIFIED",
    "current_stage": "COMPLETED",
    "report": { ... }
  }
  ```

---

## 10. Frontend Contract & State Machine

In `landing-page-v2/`:

```typescript
export type TelemetryStage =
  | 'INITIALIZING'
  | 'REPOSITORY_ACQUISITION'
  | 'ROOT_CAUSE_CLUSTERING'
  | 'SOURCE_INTELLIGENCE'
  | 'PATCH_PLANNING'
  | 'PATCH_GENERATION'
  | 'PATCH_VALIDATION'
  | 'SANDBOX_VERIFICATION'
  | 'COMPLETED'
  | 'FAILED';

export interface RemediationEvent {
  event_id: string;
  workflow_id: string;
  sequence: number;
  timestamp: string;
  event_type: string;
  stage: TelemetryStage;
  stage_index: number;
  total_stages: number;
  message: string;
  metadata?: Record<string, any>;
}

export interface TelemetryState {
  workflowId: string | null;
  status: 'IDLE' | 'CONNECTING' | 'STREAMING' | 'COMPLETED' | 'FAILED';
  currentStage: TelemetryStage;
  stageIndex: number;
  totalStages: number;
  logs: RemediationEvent[];
  error: string | null;
  report: RemediationReport | null;
}
```

---

## 11. Security & Redaction Rules

1. **Session & Workflow Scoping**: Workflows are bound to the creator's session cookie. Telemetry event streams will reject requests without matching session cookies.
2. **Regex Redaction Pipeline**: All emitted telemetry messages pass through `sanitize_for_logging()` to redact tokens (`ghp_[a-zA-Z0-9]+`), API keys, and sensitive environment keys.
3. **Zero Secrets in Memory Buffer**: Event buffer stores only sanitized strings and structured metadata.

---

## 12. Testing Strategy for Future Implementation

- **Unit Tests (`tests/unit/test_telemetry_event_bus.py`)**:
  - Event model validation and JSON serialization.
  - Monotonic sequence numbering and ring buffer eviction.
  - Secret redaction filter on event payloads.
- **Integration Tests (`tests/integration/test_remediation_sse_stream.py`)**:
  - `MasterOrchestrator` emits expected 7-stage events during live workflow run.
  - Failure in Stage 3 (`SOURCE_MAPPING_AMBIGUOUS`) emits `STAGE_FAILED` and terminal `WORKFLOW_FAILED`.
  - Reconnection test with `Last-Event-ID` header replays missed events.
- **Frontend Typecheck & Lint**:
  - `npm run build` and `oxlint` validation on new SSE hooks and types.

---

## 13. Proposed Future Code Architecture

When implementation is approved in subsequent micro-steps:

```
accessifix-engine/
  engine/
    telemetry/
      __init__.py
      models.py          # RemediationJob, RemediationEvent, Stage definitions
      event_bus.py       # In-memory async EventBus with sequence buffer
    api/
      remediations.py    # Updated POST (async) and GET /events (SSE stream)

landing-page-v2/
  src/
    types/
      telemetry.ts       # RemediationEvent, TelemetryStage
    services/
      telemetry.ts       # EventSource wrapper with reconnect & error handling
    components/
      TelemetryTerminal.tsx # Visual animated terminal card with step-by-step badges
```

---

## 14. Risks & Mitigations

| Risk | Severity | Mitigation |
| --- | --- | --- |
| **Connection Dropped Mid-Flight** | Low | Browser `EventSource` automatically reconnects; server replays events via `Last-Event-ID`. |
| **Server Restart During Active Run** | Medium | Job status returns `FAILED` with `SERVER_RESTARTED` code; frontend prompts user to re-run. |
| **Memory Growth from Old Jobs** | Low | In-memory job store uses TTL eviction (clears jobs older than 1 hour or max 1,000 jobs). |
| **Subprocess Output Volume** | Low | Telemetry emits milestone summaries only (not raw high-frequency terminal stdout). |

---

## 15. Final Recommendation

Micro-Step 15A design provides a clean, robust, and non-destructive event contract for real-time telemetry.

**Recommended Next Step (Upon User Approval):**
**Micro-Step 15B — Backend Telemetry & SSE Endpoint Implementation**: Implement `engine/telemetry/models.py`, `engine/telemetry/event_bus.py`, hook telemetry into `MasterOrchestrator`, and add the SSE streaming route in `engine/api/remediations.py`.
