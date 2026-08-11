# Micro-Step 11: Evidence + Reporting Contract

## Objective
Create a stable `Evidence + Reporting Contract` between the internal orchestration engine and the future UI. The frontend should receive a clean representation of the remediation workflow, without needing to understand backend internals or re-run any processing.

## Starting State
Micro-Step 10 introduced the `MasterOrchestrator` to tie together all backend components. It returned a basic `RemediationWorkflowResult` containing primarily IDs and statuses. To get full context, a UI would have needed to query the database/system for each stage's detailed evidence, introducing unnecessary complexity.

## What Was Implemented
- Created the **`RemediationReport`** model in `engine/models/report.py`. It is a Pydantic model designed for safe, clean JSON serialization for the UI. It omits backend internals while preserving crucial fields (Finding, Root Cause, Source Location, Patch details, Validation checks, Sandbox verification).
- Modified **`RemediationWorkflowResult`** (the internal orchestration object) to carry the intermediate evidence (`finding`, `cluster`, `source_mapping_result`, `patch_plan`, `patch_candidate`, `validation_result`, `sandbox_result`).
- Implemented **`RemediationReportBuilder`** in `engine/orchestrator/report_builder.py`. Its sole responsibility is transforming the internal `RemediationWorkflowResult` into the clean, UI-facing `RemediationReport`.
- Created a FastAPI endpoint at `POST /api/v1/remediations/workflow` that executes the master workflow and returns the `RemediationReport`.
- Created deterministic tests in `tests/integration/test_report_builder.py` validating successful remediation reports, failure scenarios (e.g. `AMBIGUOUS` source mappings), and JSON serialization.

## Architecture & Data Flow
```
MasterOrchestrator (Internal)
        ↓
RemediationWorkflowResult (Internal)
        ↓
RemediationReportBuilder (Transformer)
        ↓
RemediationReport (API Contract)
        ↓
API (/api/v1/remediations/workflow)
        ↓
FUTURE UI
```

## Trust Model
- **AI Rationale:** The report exposes `patch.rationale` as the AI's *intended* reason for the change, not as proof.
- **Validation Evidence:** Deterministic validation checks are explicitly passed through.
- **Verification:** The `VERIFIED` final status is strictly derived from the `SandboxVerificationResult`, preserving AccessiFix's core product principle: *Deterministic systems validate. Runtime verification proves.*

## Failure States
If the workflow fails at any stage (e.g., `SOURCE_MAPPING_AMBIGUOUS` or `PATCH_VALIDATION_FAILED`), the `RemediationReportBuilder` correctly builds the report with the available evidence up to that point. The frontend can safely introspect `failure_stage` and `final_status`.

## API Contract
Route: `POST /api/v1/remediations/workflow`
Returns: `RemediationReport` (JSON)

## Tests
- `test_report_builder_success`: Validates all fields are correctly populated from a simulated successful `RemediationWorkflowResult` and that the report serializes to JSON securely.
- `test_report_builder_ambiguous_source`: Validates that failure states correctly halt evidence population (e.g., no patch or sandbox data) and reflect the proper status.
- Integration tests (`test_master_workflow.py`) run cleanly with the new `RemediationWorkflowResult` extensions.

## Security
- No GitHub PATs, OAuth tokens, or secrets leak into the report.
- The `unified_diff` is serialized safely as text for the frontend to render.
- Directory paths from `RepositoryAcquirer` are NOT leaked; only relative source file paths (`src/App.tsx`) are exposed.

## PROVEN
- `RemediationReportBuilder` correctly transforms `RemediationWorkflowResult` evidence into a UI-safe JSON structure.
- Failure states preserve existing evidence.
- Full master orchestration continues to function perfectly (validated by test suite).

## UNPROVEN
- Real UI consumption of this API contract.
- End-to-end streaming of evidence (the API currently blocks until the workflow finishes).

## Known Limitations
- The report is generated synchronously at the very end of the workflow. For long-running remediations, a future Micro-Step should implement real-time WebSocket evidence streaming.
- `Root Cause` is currently tightly coupled to the clustering engine's `likely_root_cause`.
- We currently do not persist the report to a database; it is just returned in the HTTP response.

## Files Changed
- `accessifix-engine/engine/orchestrator/models.py` (Modified)
- `accessifix-engine/engine/orchestrator/master_workflow.py` (Modified)
- `accessifix-engine/engine/api/app.py` (Modified)
- `accessifix-engine/engine/models/report.py` (New)
- `accessifix-engine/engine/orchestrator/report_builder.py` (New)
- `accessifix-engine/engine/api/remediations.py` (New)
- `accessifix-engine/tests/integration/test_report_builder.py` (New)

## Files Intentionally Unchanged
- The frontend UI `landing-page-v1`.
- Core deterministic sandbox execution.
- LLM Patch Generation logic.

## Next Micro-Step
- **Developer Sandbox Dashboard UI**: Build a clean frontend page that consumes the `RemediationReport` API to visually display the evidence, diff, and verification status to the developer.
