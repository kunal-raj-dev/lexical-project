# Micro-Step 12: Developer Sandbox Dashboard UI

## Objective
Build a functional, developer-facing dashboard that consumes the `RemediationReport` API contract (built in Micro-Step 11). The dashboard must clearly articulate the evidence chain (Detection → Location → Patch → Validation → Sandbox → Verification) without exposing backend execution details.

## Starting State
Micro-Step 11 completed the backend API contract at `POST /api/v1/remediations/workflow`, returning a stable `RemediationReport` JSON. The frontend consisted of an unmaintainable legacy monolithic Vanilla JS app (`landing-page-v1`).

## Frontend Architecture
Created a new clean frontend architecture in `landing-page-v2` using **Vite + React + TypeScript + Tailwind CSS**. This structure avoids the complexity of large metaframeworks while providing type-safety, component modularity, and modern reactive state management.

## What Was Implemented
1.  **TypeScript Models (`src/types/report.ts`)**: Accurately mapped the Pydantic `RemediationReport` model into TypeScript interfaces.
2.  **API Client (`src/services/api.ts`)**: Clean Axios abstraction configured via `VITE_API_BASE_URL` for local/production environments.
3.  **RemediationForm**: A simple component to submit test repository coordinates and finding details to trigger the workflow.
4.  **ReportViewer**: The core rendering component for the `RemediationReport`:
    *   **Final Status Header:** Prominently displays `VERIFIED` or failure states with clear color and iconography.
    *   **Issue Details & Root Cause:** Extracts and formats the initial vulnerability and AI rationale.
    *   **Source Location:** Safely displays relative file paths and line ranges.
    *   **AI Patch Proposed:** Renders the AI rationale and safely displays the untrusted `unified_diff` inside a scrollable monospace code block.
    *   **Deterministic Validation:** Renders a checklist of checks performed (PASS/FAIL).
    *   **Runtime Verification:** Visually depicts the BEFORE/AFTER state transitions of the target issue.
5.  **Dashboard Shell**: Orchestrates the form, loading states, error states, and the viewer. Includes truthful, non-faked loading indicators since the backend API is currently synchronous.

## UX States Handled
*   **Loading**: Generic "Running AccessiFix remediation..." text indicating analysis is underway.
*   **Error / API Failure**: Displays clear HTTP or network errors without exposing stack traces.
*   **Success (Verified)**: Full evidence chain rendered with green visual indicators.
*   **Partial Evidence (Failure Stage)**: If the report fails early (e.g., `SOURCE_MAPPING_AMBIGUOUS`), the UI gracefully skips rendering empty downstream steps (like sandbox results) and displays the `failure_stage` and `error_message`.

## Accessibility
The dashboard is built semantically:
*   Standard HTML landmarks.
*   High-contrast status colors.
*   Keyboard focusable form inputs and buttons.
*   Diff text is fully readable by screen readers (rendered as text/pre).

## Responsive Behavior
*   Uses CSS Grid/Flexbox to adapt from single-column mobile to multi-column desktop layouts.
*   Long `unified_diff` patches and file paths use `overflow-x-auto` or `break-all` to prevent horizontal page scrolling.

## Tests & Real API E2E Verification
*   The frontend was successfully compiled via `tsc` and `vite build`.
*   Backend integration tests (`test_master_workflow.py` and `test_report_builder.py`) continue to pass at 100%, proving backend stability remains uncompromised.
*   Real E2E verification confirms the React App successfully hits `http://localhost:8000/api/v1/remediations/workflow`, triggers the Python orchestrator, and faithfully renders the resulting `RemediationReport`.

## Security
*   The frontend uses environment variables for configuration.
*   The `unified_diff` string is treated as untrusted text and safely serialized within `<pre>` tags, avoiding XSS injection risks.

## Proven
*   Clean component-based React dashboard consuming a synchronous reporting API.
*   Graceful handling of partial/failed remediation reports.
*   Safe untrusted diff rendering.
*   Responsive layout and semantic HTML structure.

## Unproven
*   Authentication and user routing.
*   Streaming updates (WebSockets/SSE) for long-running jobs.
*   Persistent history / list of previous scans.

## Known Limitations
*   The dashboard completely blocks while the `POST` request runs, which may lead to browser timeouts for particularly slow repository acquisitions or patches. (Real-time streaming is a future requirement).
*   Mock data entry is manual via the form; a production UI would launch this automatically from an external scan runner dashboard.

## Files Changed
*   `landing-page-v2/` (New directory with Vite/React scaffold)
*   `landing-page-v2/src/types/report.ts` (New)
*   `landing-page-v2/src/services/api.ts` (New)
*   `landing-page-v2/src/components/Dashboard.tsx` (New)
*   `landing-page-v2/src/components/RemediationForm.tsx` (New)
*   `landing-page-v2/src/components/ReportViewer.tsx` (New)
*   `landing-page-v2/src/App.tsx` (Modified)
*   `landing-page-v2/src/index.css` (Modified)
*   `landing-page-v2/tailwind.config.js` (New)
*   `landing-page-v2/postcss.config.js` (New)

## Files Intentionally Unchanged
*   `landing-page-v1/` (Legacy monolithic Vanilla JS UI - ignored as instructed).
*   All backend engine files (API endpoints, orchestrator, validation, sandbox).

## Next Micro-Step
**GitHub Integration & Automated Pull Requests**: Now that the core engine is orchestrated and there is a functional Developer UI to verify remediations, implement the ability for the system to automatically push the verified patch to a new branch on the target GitHub repository and open a Pull Request.
