# ACCESSIFIX — MICRO-STEP 14A
# PROJECT TRUTH RECONCILIATION

## 1. Objective
Establish one single, accurate, evidence-backed source of truth across the AccessiFix repository before starting GitHub integration. Reconcile outdated historical statements in `CURRENT_STATE.md` with actual verified code, passing test suites, and micro-step reports.

## 2. Why Reconciliation Was Necessary
Over many independent micro-steps and multiple AI coding assistant sessions, the AccessiFix codebase evolved significantly. However, `CURRENT_STATE.md` retained historical statements claiming certain core components (e.g. Master Orchestrator integration, Source Intelligence microservice client, commit SHA verification, sandbox re-scanning, and React frontend) were missing or unintegrated, when they had actually been implemented and tested. Left uncorrected, these historical contradictions risk causing future LLM agents to rebuild existing code or abandon working architecture.

## 3. Sources Inspected
- **Backend Code**: `accessifix-engine/engine/` (`orchestrator/master_workflow.py`, `repository/acquirer.py`, `ai/patch_generator.py`, `ai/patch_validator.py`, `sandbox/executor.py`, `source_intelligence/client.py`, `api/remediations.py`)
- **Source Intelligence Microservice**: `packages/source-intelligence/src/` (`server.ts`, `parser/`, `matcher/`, `config/`)
- **Canonical Frontend**: `landing-page-v2/` (`src/App.tsx`, `src/components/`, `src/services/api.ts`)
- **Test Suites**:
  - Python tests: `accessifix-engine/run_tests_safely.py`, `tests/integration/test_master_workflow.py`, `tests/integration/test_repository_acquirer.py`, `tests/integration/test_sandbox_executor.py`
  - Node tests: `packages/source-intelligence/tests/integration/source-mapping.test.ts`
  - React production build: `landing-page-v2/` (`npm run build`)
- **Context Documentation**: `docs/AI_CONTEXT/00_PROJECT_TRUTH.md` through `13C-landing-page-migration.md`

## 4. Actual Architecture
The verified canonical architecture of AccessiFix is:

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

## 5. Capability Matrix

| # | Capability | Implementation Location | Test Location | Current Status | Confidence | Notes |
|---|---|---|---|---|---|---|
| 1 | Runtime scanning | `accessifix-engine/engine/scanner/` | `check_scanner.py` | PROVEN | High | Playwright + Axe-core in Python |
| 2 | Axe integration | `accessifix-engine/engine/scanner/` | `test_v1_pipeline.py` | PROVEN | High | WCAG 2.2 rule evaluation |
| 3 | Root-cause clustering | `accessifix-engine/engine/clustering/` | `check_m2_cluster.py` | PROVEN | High | Groups duplicate DOM selectors |
| 4 | Source Intelligence Microservice | `packages/source-intelligence/` | `source-mapping.test.ts` | PROVEN — CONTROLLED FIXTURE | High | TypeScript Compiler API AST parser; enforces `SOURCE_ROOT_VIOLATION` security |
| 5 | Python ↔ Node Integration | `accessifix-engine/engine/source_intelligence/` | `test_source_intelligence_client.py` | PROVEN — CONTROLLED FIXTURE | High | Python `httpx` client sends JSON payload to Node Fastify service |
| 6 | Repository Acquisition | `accessifix-engine/engine/repository/` | `test_repository_acquirer.py` | PROVEN | High | Clones public Git repositories over HTTPS into isolated temp dirs |
| 7 | Commit SHA Verification | `accessifix-engine/engine/repository/acquirer.py` | `test_repository_acquirer.py` | PROVEN | High | Strict `git checkout <sha>` & `git rev-parse HEAD` checking |
| 8 | PatchPlan Model & Boundary | `accessifix-engine/engine/models/patch_plan.py` | `test_master_workflow.py` | PROVEN | High | Scopes patch target file and context range |
| 9 | AI Patch Generator | `accessifix-engine/engine/ai/patch_generator.py` | `test_real_llm_patch_generator.py` | PROVEN — CONTROLLED FIXTURE | High | Strict prompt formatting, LLM gateway / mock fallback |
| 10 | Prompt Injection Defense | `accessifix-engine/engine/ai/patch_generator.py` | `test_master_workflow.py` | PROVEN | High | Status set to `REJECTED` if prompt attack detected |
| 11 | Deterministic Patch Validation | `accessifix-engine/engine/ai/patch_validator.py` | `test_sandbox_executor.py` | PROVEN | High | Validates unified diff syntax, target lines, and file bounds |
| 12 | Sandbox Execution | `accessifix-engine/engine/sandbox/executor.py` | `test_sandbox_executor.py` | PROVEN — CONTROLLED FIXTURE | High | Applies diff, starts Node static server, executes live re-scan |
| 13 | Accessibility Re-scan | `accessifix-engine/engine/sandbox/` | `test_master_workflow.py` | PROVEN — CONTROLLED FIXTURE | High | Re-runs Axe-core in sandbox to compare before vs after violations |
| 14 | Verified Fix Determination | `accessifix-engine/engine/models/sandbox_verification.py` | `test_master_workflow.py` | PROVEN — CONTROLLED FIXTURE | High | Yields `VERIFIED` status when target violation is completely resolved |
| 15 | Master Orchestration | `accessifix-engine/engine/orchestrator/master_workflow.py` | `test_master_workflow.py` | PROVEN — CONTROLLED FIXTURE | High | Synchronously coordinates acquisition -> intel -> patch -> validate -> sandbox -> report |
| 16 | Evidence / Reporting Contract | `accessifix-engine/engine/models/report.py` | `test_report_builder.py` | PROVEN | High | `RemediationReport` JSON contract |
| 17 | FastAPI Endpoint | `accessifix-engine/engine/api/remediations.py` | `test_phase7_api.py` | PROVEN | High | `POST /api/v1/remediations/workflow` |
| 18 | React Workspace Dashboard | `landing-page-v2/src/components/Dashboard.tsx` | `npm run build` | PROVEN | High | `RemediationForm` & `ReportViewer` in `/app` route |
| 19 | Design System | `landing-page-v2/src/index.css` & `tailwind.config.js` | `npm run build` | PROVEN | High | Dark glassmorphism, electric blue/teal highlights, custom scrollbars |
| 20 | Marketing Homepage | `landing-page-v2/src/components/HomePage.tsx` | `npm run build` | PROVEN | High | Hero, Problem, Architecture, Features, Trust, CTA, Footer |
| 21 | `/` Home Route | `landing-page-v2/src/App.tsx` | `npm run build` | PROVEN | High | Client-side history API routing |
| 22 | `/app` Workspace Route | `landing-page-v2/src/App.tsx` | `npm run build` | PROVEN | High | Renders developer dashboard workspace |
| 23 | Public Git HTTPS Support | `accessifix-engine/engine/repository/acquirer.py` | `test_repository_acquirer.py` | PROVEN | High | Clones public Git URLs without credentials |
| 24 | GitHub API Integration | N/A | N/A | NOT IMPLEMENTED | High | GitHub REST/GraphQL API integration not built |
| 25 | Private GitHub Auth (OAuth/PAT) | N/A | N/A | NOT IMPLEMENTED | High | No private repo authentication |
| 26 | Automated Branch Creation | N/A | N/A | NOT IMPLEMENTED | High | No remote branch creation |
| 27 | Automated Git Commit | N/A | N/A | NOT IMPLEMENTED | High | No remote commit pushing |
| 28 | Automated Pull Request | N/A | N/A | NOT IMPLEMENTED | High | No PR creation |
| 29 | Real-time Evidence Streaming | `accessifix-engine/engine/api/websocket.py` | N/A | PARTIALLY PROVEN | Medium | WebSocket endpoint exists, but main workflow endpoint is synchronous blocking HTTP |
| 30 | Production Repository Execution | N/A | N/A | UNPROVEN | High | Sandbox execution currently proven only against static/controlled Node fixture (`experiments/source-mapping/fixture`) |

## 6. Proven Capabilities
- Runtime Playwright + Axe-core scanning and DOM element clustering.
- Public Git repository acquisition over HTTPS into isolated temporary directories.
- Strict Git commit SHA verification via `git checkout` & `git rev-parse HEAD`.
- Deterministic Patch Validation (unified diff format check, target file boundary check, AST/syntax parse check).
- FastAPI backend router delivering `RemediationReport` JSON (`POST /api/v1/remediations/workflow`).
- Canonical React + Vite frontend (`landing-page-v2`) with dark glassmorphism design system, `/` marketing home route, and `/app` developer workspace route.

## 7. Proven — Controlled Fixture
- **Source Intelligence AST Parser**: Tested against `experiments/source-mapping/fixture/src` using TypeScript Compiler API.
- **Master Orchestrator**: Proven end-to-end integration across acquisition -> source mapping -> patch generator -> validator -> sandbox execution -> rescan report when executed against the controlled React fixture (`ProductCard.tsx`).
- **Sandbox Execution & Rescan Proof**: Proven startup of local server, application of unified diff, and live re-scanning via Playwright/Axe on the controlled fixture environment.

## 8. Partially Proven
- **WebSocket Streaming**: WebSocket route (`/ws`) exists in FastAPI app, but primary remediation API endpoint currently blocks synchronously.

## 9. Unproven
- **Arbitrary Production Repository Sandbox Execution**: Sandbox execution against complex, multi-container, or heavy build-step production applications (e.g. custom Docker containers, complex Webpack/Vite dev servers).

## 10. Not Implemented
- Private GitHub repository authentication (OAuth 2.0 / Personal Access Tokens / GitHub App).
- Automated Git branch creation and commit pushing to remote origins.
- Automated Pull Request creation on GitHub.
- User authentication and multi-tenant database persistence.

## 11. Deprecated Components
- `landing-page-v1/`: Monolithic Vanilla JS app (superseded by `landing-page-v2/`).
- `parmarth-work/lexical-main/frontend/script.js`: Monolithic Vanilla JS DOM logic (visual styles migrated to `landing-page-v2/`, script deprecated).
- Legacy Regex Parser in Stream B Node prototype (`lexical-main/.../backend`).

## 12. Documentation Contradictions Found & Corrected
1. **Contradiction 1**: `CURRENT_STATE.md` claimed Sandbox Re-scan execution was missing.
   - **Fact**: `SandboxExecutor` (`engine/sandbox/executor.py`) is implemented and fully tested in `test_sandbox_executor.py` and `test_master_workflow.py`.
   - **Correction**: Classified as `PROVEN — CONTROLLED FIXTURE`.
2. **Contradiction 2**: `CURRENT_STATE.md` claimed commit SHA verification was not strict or missing.
   - **Fact**: `RepositoryAcquirer` (`engine/repository/acquirer.py`) explicitly invokes `git checkout <sha>` and `git rev-parse HEAD`, throwing `CommitNotFoundError` on mismatch.
   - **Correction**: Classified as `PROVEN`.
3. **Contradiction 3**: `CURRENT_STATE.md` claimed Source Intelligence microservice was not integrated.
   - **Fact**: `SourceIntelligenceClient` is integrated into `MasterOrchestrator` (`master_workflow.py`).
   - **Correction**: Classified as `PROVEN — CONTROLLED FIXTURE`.
4. **Contradiction 4**: `CURRENT_STATE.md` referenced `landing-page-v1` as the active frontend.
   - **Fact**: `landing-page-v2` is the canonical React frontend with `/` and `/app` routes.
   - **Correction**: `landing-page-v1` marked as `DEPRECATED`.

## 13. Current MVP
- **INPUT**: Target website URL (or fixture path), target repository URL, commit SHA, and finding details (`rule_id`, `target_selector`).
- **PROCESS**:
  1. Python Master Orchestrator receives request at `POST /api/v1/remediations/workflow`.
  2. Acquires Git repository snapshot and verifies commit SHA.
  3. Queries Node Source Intelligence REST microservice to map runtime DOM evidence to source file & line numbers.
  4. Formulates `PatchPlan` and invokes AI Patch Generator (with strict prompt boundary defense).
  5. Deterministically validates candidate patch syntax and file boundaries.
  6. Executes candidate patch in isolated sandbox workspace and re-scans via Playwright + Axe-core.
  7. Formulates `RemediationReport` evidence payload.
- **OUTPUT**: JSON `RemediationReport` containing status (`VERIFIED` / failure reason), finding details, source location, AI patch diff, validation checks, and sandbox before/after verification states.
- **FRONTEND**: React application (`landing-page-v2`) rendering `/` product landing page and `/app` developer sandbox workspace.

## 14. Remaining Major Work (Path to Production)
1. **GitHub Integration (Micro-Step 14 & 15)**: Public/private GitHub authentication, branch creation, commit pushing, and Pull Request creation.
2. **Arbitrary Sandbox Execution**: Generalizing sandbox execution beyond static Node fixtures to support standard project build commands.
3. **Asynchronous Jobs / Streaming**: Transitioning synchronous blocking API requests to background jobs with SSE/WebSocket updates.
4. **User Authentication & Storage**: User accounts, session management, and multi-tenant scan history persistence.

## 15. Exactly ONE Recommended Next Micro-Step
**Micro-Step 14B — GitHub Integration Design**: Design the architecture boundary, data models, and API contracts for connecting GitHub repositories, managing access credentials safely, and opening automated Pull Requests without modifying any existing backend code.
