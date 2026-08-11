# ACCESSIFIX — CURRENT PROJECT STATE

**Reconciled:** Micro-Step 17D (Live Multi-Finding Integration & Cumulative GitHub PR)

---

## 1. Product Definition
AccessiFix is an AI-powered accessibility engineering system that connects runtime accessibility failures (Playwright + Axe-core) to their exact source-code cause, generates a constrained patch, validates it deterministically, executes it in an isolated sandbox, re-scans the application, and verifies whether the violation was mathematically resolved.

---

## 2. Canonical Architecture

```text
                        USER / DEVELOPER
                               │
                               ▼
                    React + Vite Frontend
                       landing-page-v2
                    (/ home & /app workspace)
                               │
                               ▼ HTTP POST
                      FastAPI Master Engine
                        accessifix-engine
                    /api/v1/remediations/workflow
                               │
                               ▼
                       MasterOrchestrator
                               │
            ┌──────────────────┼──────────────────┐
            ▼                  ▼                  ▼
      Scanner (Py)     RepositoryAcquirer   SourceIntel Client
      Playwright       Clones public Git    (httpx to Node API)
      + Axe-core       & verifies SHA             │
                                                  ▼
                                          Node Microservice
                                      packages/source-intelligence
                                      TypeScript AST Compiler API
                                                  │
            ┌─────────────────────────────────────┘
            ▼
        PatchPlan
            │
            ▼
     AIPatchGenerator (OpenRouter/Gateway + Prompt Defense)
            │
            ▼
     PatchValidator (Deterministic AST/Syntax & Scope Check)
            │
            ▼
     SandboxExecutor (Applies patch to local temp workspace,
                     starts server, runs Playwright+Axe re-scan)
            │
            ▼
     RemediationReportBuilder (Builds RemediationReport JSON)
            │
            ▼
     React ReportViewer (Displays Evidence Chain in Dashboard)
```

---

## 3. Current Product Flow

### Single-Finding Mode
1. Developer navigates to AccessiFix homepage at `/` to understand product capabilities and trust model.
2. Developer clicks **"Open Developer Workspace"** to navigate to `/app`.
3. Developer submits target repository URL, commit SHA, and finding details via `RemediationForm`.
4. `landing-page-v2` issues an HTTP POST to `/api/v1/remediations/workflow`.
5. `MasterOrchestrator` executes acquisition, AST source mapping, AI patch generation, syntax validation, sandbox trial, and re-scan verification.
6. Engine responds with `RemediationReport` JSON contract.
7. `ReportViewer` displays visual diff, source file location, validation checks, and sandbox before/after verification states.

### Batch Remediation Mode (Phase 17C)
1. Developer switches to "Batch Remediation" tab in `/app`.
2. Developer inputs repository URL, commit SHA, and findings JSON array.
3. Frontend creates queue via `POST /api/v1/queues` (async mode).
4. `RemediationQueueEngine` processes findings sequentially through `MasterOrchestrator`.
5. Frontend polls `GET /api/v1/queues/{queue_id}` every 3 seconds for progress.
6. Per-finding SSE telemetry displays in `TelemetryTerminal` for the active finding.
7. `FindingQueue` shows all findings with real-time status updates.
8. On completion, `BatchReportViewer` shows aggregate results and per-finding expandable evidence.

---

## 4. Proven Capabilities
- ✅ **Runtime Scanning**: Playwright + Axe-core scanner executing WCAG 2.2 rules in Python (`engine/scanner`).
- ✅ **Root-Cause Clustering**: Deterministic grouping of duplicate DOM element failures (`engine/clustering`).
- ✅ **Repository Acquisition**: Public Git repository cloning over HTTPS into isolated temporary directories (`engine/repository/acquirer.py`).
- ✅ **Commit SHA Verification**: Strict `git checkout <sha>` & `git rev-parse HEAD` checking throwing `CommitNotFoundError` on mismatch.
- ✅ **Prompt Injection Defense**: Guardrails in `PatchGenerator` classifying prompt attacks and setting status to `REJECTED`.
- ✅ **Deterministic Patch Validation**: Syntax parsing, target line bounds checking, and file range validation (`engine/ai/patch_validator.py`).
- ✅ **Evidence & Reporting Contract**: Pydantic `RemediationReport` schema and builder (`engine/models/report.py`, `report_builder.py`).
- ✅ **FastAPI Integration**: Working `/api/v1/remediations/workflow` REST route (`engine/api/remediations.py`).
- ✅ **Canonical React Frontend**: React + Vite frontend (`landing-page-v2`) with dark glassmorphism design system (`styles.css` tokens migrated), `/` product home route, and `/app` developer sandbox workspace route.
- ✅ **GitHub API Client & Secure Vault**: Async httpx-based GitHub REST client (`engine/github/client.py`) and AES-256-GCM token vault (`engine/github/vault.py`) with secret redaction and error classification.
- ✅ **GitHub OAuth & Connection Flow**: Server-side OAuth 2.0 authorization, cryptographic CSRF state protection, code exchange, and status endpoints (`/api/v1/github/authorize`, `/callback`, `/status`, `/disconnect`).
- ✅ **SSE Telemetry Streaming**: In-memory EventBus with monotonic sequence numbering, secret redaction, and `GET /api/v1/remediations/{workflow_id}/events` SSE endpoint (`engine/telemetry/`).
- ✅ **Interactive Verified Diff Visualizer**: Side-by-side and unified diff viewing with `diffParser.ts` and `VerifiedDiffViewer.tsx`.
- ✅ **Backend Multi-Finding Queue**: Sequential queue execution, snapshot evolution, AST drift protection, atomic rollback, batch reporting (`engine/queue/`).
- ✅ **Frontend Multi-Finding Dashboard**: Batch remediation UI with FindingQueue, BatchReportViewer, FindingResultCard, queue polling, per-finding SSE telemetry, responsive layout, and full accessibility.
- ✅ **Cumulative GitHub Batch Publisher**: Multi-commit branch creation, single batch PR opening, TOCTOU base SHA verification, single-file boundary enforcement, and failed finding exclusion (`engine/github/publisher.py`, `engine/api/github.py`).

---

## 5. Proven — Controlled Fixture
*Capabilities verified end-to-end against controlled local React/Node fixtures (`experiments/source-mapping/fixture/src`):*

- 🧪 **AST Source Intelligence Microservice**: Node.js REST API (`packages/source-intelligence`) using TypeScript Compiler API for AST parsing; enforces `SOURCE_ROOT_VIOLATION` security boundaries.
- 🧪 **Python ↔ Node Integration**: Async HTTP client (`engine/source_intelligence/client.py`) connecting Python orchestrator to Node microservice.
- 🧪 **AI Patch Generator**: AI patch generation with OpenRouter/gateway integration or mock fallback (`engine/ai/patch_generator.py`).
- 🧪 **Sandbox Execution & Re-scan**: Isolated workspace application of unified diffs, local server startup, and live Playwright re-scanning (`engine/sandbox/executor.py`).
- 🧪 **Master Orchestrator**: Synchronous end-to-end execution of full workflow from acquisition to verified report (`engine/orchestrator/master_workflow.py`).

---

## 6. Partially Proven
- ⏳ **WebSocket Progress Streaming**: Superseded by SSE telemetry streaming (Phase 15). WebSocket endpoint still exists but is no longer the primary transport.

---

## 7. Unproven / Not Implemented
- ❌ **Cumulative Multi-Finding GitHub PR**: Automated branch creation, cumulative commit pushing, and opening a single GitHub PR containing all verified batch fixes.
- ❌ **Arbitrary Production Repository Sandbox Execution**: Sandbox execution against complex, multi-container, or heavy build-step production applications (e.g. custom Docker containers, complex Webpack/Vite dev servers).
- ❌ **User Authentication & Persistence**: User login, OAuth sessions, and multi-tenant database persistence.
- ❌ **Queue-Level SSE**: Backend does not expose queue-level SSE events; queue progress uses HTTP polling.

---

## 8. Deprecated / Legacy Components
- 🗑️ `landing-page-v1/`: Monolithic Vanilla JS frontend (superseded by `landing-page-v2/`).
- 🗑️ `parmarth-work/lexical-main/frontend/script.js`: Monolithic Vanilla JS DOM logic (visual styles migrated to `landing-page-v2/`, script deprecated).
- 🗑️ Legacy Regex Parser in Stream B Node prototype (`lexical-main/.../backend`).

---

## 9. Canonical Frontend
- **Directory**: `landing-page-v2/`
- **Tech Stack**: React 19 + Vite 8 + TypeScript 6 + Tailwind 4
- **Routes**:
  - `/` -> Marketing Landing Page (`HomePage.tsx`, `Hero.tsx`, `ProblemSection.tsx`, `Architecture.tsx`, `FeaturesSection.tsx`, `TrustSection.tsx`, `CTASection.tsx`, `Footer.tsx`)
  - `/app` -> Developer Workspace Dashboard (`Dashboard.tsx`, `RemediationForm.tsx`, `ReportViewer.tsx`, `TelemetryTerminal.tsx`, `VerifiedDiffViewer.tsx`, `FindingQueue.tsx`, `BatchReportViewer.tsx`, `FindingResultCard.tsx`, `GitHubConnectCard.tsx`)
- **API Boundary**: 
  - Single: `POST /api/v1/remediations/workflow` -> `RemediationReport`
  - Batch: `POST /api/v1/queues` + `GET /api/v1/queues/{queue_id}` -> `QueueResponse` / `RemediationBatchReport`
  - SSE: `GET /api/v1/remediations/{workflow_id}/events` (per-finding telemetry)

---

## 10. Canonical Backend
- **Master Engine**: Python FastAPI (`accessifix-engine/`)
- **GitHub Integration**: Client, Vault & OAuth Auth (`engine/github/`, `engine/api/github.py`)
- **Microservices**: Node.js Source Intelligence REST API (`packages/source-intelligence/`) running on `http://localhost:8001`
- **Orchestrator**: `MasterOrchestrator` (`engine/orchestrator/master_workflow.py`)

---

## 11. Current MVP
- **INPUT**: Website URL / fixture path, target repository URL, commit SHA, and finding details (`rule_id`, `target_selector`).
- **PROCESS**:
  1. Python `MasterOrchestrator` handles request at `POST /api/v1/remediations/workflow`.
  2. Clones public Git repo over HTTPS and verifies commit SHA.
  3. Queries Node Source Intelligence microservice for AST source mapping.
  4. Formulates `PatchPlan` and generates AI patch candidate.
  5. Deterministically validates syntax, file bounds, and safety.
  6. Executes patch in sandbox and re-scans via Playwright + Axe-core.
  7. Assembles `RemediationReport`.
- **OUTPUT**: Structured `RemediationReport` JSON returned to React UI (`/app`).
- **LIMITATIONS**: Synchronous execution; requires public HTTPS Git URL or local path; sandbox execution currently tuned for Node/static server fixtures.

---

## 12. Known Technical Risks
- **Operational Complexity**: Requires running Python FastAPI engine + Node.js Source Intelligence microservice simultaneously.
- **Node Test Environment Path Boundary**: Node Source Intelligence Jest integration tests require `SOURCE_REPOSITORY_ROOT` environment variable to match the test fixture root path to avoid `SOURCE_ROOT_VIOLATION` (403).

---

## 13. Production Gaps
1. Cumulative multi-finding GitHub PR publication for batch remediation results.
2. Arbitrary build tool sandbox execution (Docker containers / configurable build commands).
3. Multi-tenant database persistence (SQLAlchemy / PostgreSQL).
4. Queue-level SSE streaming (currently uses HTTP polling for queue progress).

---

## 14. Current Development Phase
**Phase 17**: Multi-Finding Queue & Batch Orchestration (COMPLETE).

---

## 15. Completed Micro-Steps
- **Micro-Step 10**: Master Workflow Orchestration ✅
- **Micro-Step 11**: Evidence + Reporting Contract ✅
- **Micro-Step 12**: Developer Sandbox Dashboard UI ✅
- **Micro-Step 13A**: Friend Frontend Audit ✅
- **Micro-Step 13B**: Design System Migration ✅
- **Micro-Step 13C**: Landing Page Migration ✅
- **Micro-Step 14A**: Project Truth Reconciliation ✅
- **Micro-Step 14B**: GitHub Integration Design ✅
- **Micro-Step 14C**: GitHub API Client & Token Vault ✅
- **Micro-Step 14D**: GitHub OAuth Authentication Flow ✅
- **Micro-Step 14E-A**: Verified Patch Publication Contract & Threat Model ✅
- **Micro-Step 14E-B**: GitHub Verified Patch Publisher Implementation ✅
- **Micro-Step 14F**: Frontend GitHub Integration ✅
- **Micro-Step 14G**: Live GitHub Publication Verification Suite ✅
- **Micro-Step 15A**: Remediation Event Contract & Telemetry Architecture (DESIGN COMPLETE) ✅
- **Micro-Step 15B**: Backend Telemetry + SSE Streaming Implementation ✅
- **Micro-Step 15C**: Frontend Telemetry & Live Terminal UI Integration ✅
- **Micro-Step 16A**: Interactive Verified Diff + Evidence Visualizer ✅
- **Micro-Step 17A**: Multi-Finding Workflow Architecture & Safety Contract (DESIGN COMPLETE) ✅
- **Micro-Step 17B**: Backend Multi-Finding Queue & Snapshot Evolution Engine ✅
- **Micro-Step 17C**: Frontend Multi-Finding Dashboard & Batch Report Visualizer ✅
- **Micro-Step 17D**: Live Multi-Finding Integration & Cumulative GitHub PR ✅

---

## 16. Current Next Micro-Step
**Micro-Step 18A — Automated Multi-Tenant Remediation Pipeline & Scheduled Scans**: Standing background monitoring, periodic scan triggers, and multi-tenant persistence.

---

## 17. Important Documentation
- `docs/AI_CONTEXT/00_PROJECT_TRUTH.md` - Master product vision & trust principles.
- `docs/AI_CONTEXT/14A-project-truth-reconciliation.md` - Reconciliation audit report.
- `docs/AI_CONTEXT/14B-github-integration-design.md` - GitHub integration design report.
- `docs/AI_CONTEXT/14C-github-api-client-token-vault.md` - GitHub API Client & Vault report.
- `docs/AI_CONTEXT/14D-github-authentication.md` - GitHub OAuth Authentication report.
- `docs/AI_CONTEXT/14E-A-publication-contract.md` - Verified Patch Publication Contract & Threat Model.
- `docs/AI_CONTEXT/14E-B-github-publisher.md` - GitHub Publisher Implementation report.
- `docs/AI_CONTEXT/14F-frontend-github-integration.md` - Frontend GitHub Integration report.
- `docs/AI_CONTEXT/14G-live-github-publication-verification.md` - Live GitHub Publication Verification Suite report.
- `docs/AI_CONTEXT/15-full-system-audit.md` - Post-Phase-14 Comprehensive System Audit report.
- `docs/AI_CONTEXT/15A-telemetry-event-contract.md` - Remediation Event Contract & Telemetry Architecture report.
- `docs/AI_CONTEXT/15B-backend-telemetry-sse.md` - Backend Telemetry & SSE Streaming Implementation report.
- `docs/AI_CONTEXT/15C-frontend-telemetry-ui.md` - Frontend Telemetry & Live Terminal UI Integration report.
- `docs/AI_CONTEXT/16A-interactive-diff-visualizer.md` - Interactive Verified Diff & Evidence Visualizer report.
- `docs/AI_CONTEXT/17A-multi-finding-architecture.md` - Multi-Finding Workflow Architecture & Safety Contract.
- `docs/AI_CONTEXT/17B-backend-multi-finding-queue.md` - Backend Multi-Finding Queue & Snapshot Evolution Engine report.
- `docs/AI_CONTEXT/17C-frontend-multi-finding-dashboard.md` - Frontend Multi-Finding Dashboard & Batch Report Visualizer report.
- `docs/AI_CONTEXT/17D-live-multi-finding-integration.md` - Live Multi-Finding Integration & Cumulative GitHub PR report.
- `docs/architecture/github-integration.md` - Architectural specification & state machine.
- `docs/decisions/ADR-002-github-integration.md` - Architecture Decision Record for GitHub.
- `docs/decisions/ADR-003-verified-patch-publication.md` - ADR for Verified Patch Publication.
