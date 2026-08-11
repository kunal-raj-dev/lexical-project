# 01 MASTER AUDIT: RECONCILIATION & ARCHITECTURE

## 1. Task
A comprehensive project archaeology and reconciliation audit to understand the state of the AccessiFix project after two developers and multiple AI agents worked on it. The goal was to reconstruct the true product vision, identify overlapping or conflicting development streams, evaluate technical debt, and recommend a unified architectural path.

## 2. Starting State
The repository contained a split architecture with an unmerged directory (`lexical-main/lexical-main`) representing a second developer's work, sitting alongside the original `accessifix-engine` and `landing-page-v1`.

## 3. Development Streams
### Stream A (Original Implementation)
- **Location**: `accessifix-engine/` and `landing-page-v1/`
- **Tech Stack**: Python (FastAPI), Playwright, Axe-core, SQLite, Vanilla JS.
- **Capabilities**: Real headless browser scanning, deterministic DOM finding clustering, LLM fix generation (via Mock fallback or real API), simulated DOM-level verification.

### Stream B (Friend's Implementation)
- **Location**: `lexical-main/lexical-main/backend/` and `lexical-main/lexical-main/index.html`
- **Tech Stack**: Node.js (Express, TypeScript), Vite/Vanilla JS.
- **Capabilities**: API routing for scans, a "Source Intelligence" engine that downloads GitHub Zipballs, and an attempt to map DOM clusters to source code files.

## 4. What Was Inspected
- Entire repository file tree.
- Stream A `engine/` (FastAPI router, orchestrator, simulator/sandbox, config).
- Stream B `src/` (Express router, controllers, AI fix service, source matcher, source runner, repo downloader).
- Frontend monolithic `script.js` files in both streams.

## 5. Product Reconstruction
AccessiFix is an AI-powered accessibility engineering system. It does not just scan for violations; it clusters them, links them to source code components, generates targeted patches, and deterministically verifies the fix.

## 6. Target Workflow
`URL Scan` $\rightarrow$ `Unified Findings` $\rightarrow$ `Root-Cause Clusters` $\rightarrow$ `GitHub Repo Linked` $\rightarrow$ `Commit SHA Pinned` $\rightarrow$ `Source Intelligence AST Mapping` $\rightarrow$ `Specialized Fix Agent` $\rightarrow$ `Patch Generation` $\rightarrow$ `Deterministic Validation Sandbox` $\rightarrow$ `Re-scan Proof`.

## 7. Actual Workflow
The actual workflow is heavily fragmented:
- `URL Scan` $\rightarrow$ `Clusters`: Works flawlessly in Stream A (Python).
- `GitHub Repo` $\rightarrow$ `Source Mapping`: Implemented in Stream B (Node), but uses naive regex grep (`line.includes("id")`) instead of true AST parsing.
- `Patch Validation` $\rightarrow$ `Sandbox`: Implemented in Stream A (Python), but only runs a simulated patch against a virtual DOM snippet, not the real repository.

## 8. Stream Reconciliation
| Area | Stream A (Python) | Stream B (Node) | Relationship | Recommended Final Version |
| :--- | :--- | :--- | :--- | :--- |
| Core Scanning & Clustering | Excellent, robust Playwright integration | Uses Axe but lacks robust clustering | Keep A | **Keep A** (Python) |
| Source Repo Download | Missing | Implemented via GitHub Zipball | Complementary | **Merge into A** |
| Source Matching | Missing | Implemented using naive Regex | Rewrite | **Rewrite** (Needs AST/Tree-sitter) |
| Fix Generation | LLM Gateway with Zod validation | Gemini/OpenAI integration | Duplicate | **Keep A** |
| Frontend | Monolithic Vanilla JS | Monolithic Vanilla JS | Duplicate / Broken | **Rewrite** in React |

## 9. Architecture
Current architecture is a severe case of "AI Drift". Two separate backend paradigms exist simultaneously. The Python backend successfully achieves the scanning phase, while the Node backend attempts (but poorly executes) the source intelligence phase.

## 10. Proposed Architecture
Adopt **Stream A (Python FastAPI)** as the definitive master backend engine.
Discard Stream B (Node Express) but salvage its product concepts (GitHub Repo linking).
Rebuild the **Source Intelligence Engine** inside Python using `tree-sitter-python` or a dedicated Node.js microservice purely for AST parsing, abandoning regex grep matching entirely.

## 11. File Structure
### Current Structure:
```text
/accessifix-engine/ (Python Backend)
/landing-page-v1/ (Vanilla JS Frontend)
/lexical-main/lexical-main/backend/ (Node Backend - Stream B)
/lexical-main/lexical-main/index.html (Vanilla JS Frontend - Stream B)
```

### Proposed Structure:
```text
accessifix/
├── apps/
│   ├── web/ (New React/Vite Frontend)
│   └── api/ (FastAPI Python Backend - Ported from accessifix-engine)
├── packages/
│   ├── source-intelligence/ (New AST Tree-Sitter parsing engine)
│   └── shared-contracts/
└── docs/
    └── AI_CONTEXT/
```

## 12. Feature Matrix
| Product Capability | Exists | Working | Stream | MVP? | Quality | Notes |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| Playwright + Axe Scanning | Yes | Yes | A | Yes | High | Very robust in Python |
| Root-Cause DOM Clustering | Yes | Yes | A | Yes | High | Deterministic fingerprinting works |
| GitHub Repository Linking | Yes | Partial | B | Yes | Med | Downloads zipball correctly |
| Source Code AST Parsing | No | No | - | Yes | - | Missing entirely |
| DOM-to-Source Mapping | Yes | Poor | B | Yes | Low | Uses fragile Regex instead of AST |
| AI Patch Generation | Yes | Yes | A & B | Yes | High | Both use valid schemas |
| Sandbox Re-scan Validation | Yes | Partial | A | Yes | Med | Simulates DOM patch, doesn't build app |

## 13. Data Contracts
There is no unified contract repository. Both Python (Pydantic) and Node (Zod/TypeScript) define `Cluster`, `Finding`, and `Fix` differently. A `shared-contracts` approach is desperately needed.

## 14. Security
- **SSRF Risk**: The Node backend (Stream B) does not have the robust SSRF internal-IP blocking that the Python backend (Stream A) has in `url_validator.py`.
- **Zipball Execution**: Stream B downloads external GitHub repositories and extracts them to disk. It does not run them yet, but if it did, it would require severe container isolation.

## 15. Testing
Verified that Stream A Python execution succeeds via E2E API calls. Did not run Stream B Node endpoints as they are being deprecated.

## 16. Product Debt
Over-promising "Verified Source Patches" when the underlying matcher is just running regex over `.tsx` files.

## 17. Technical Debt
Two backends, monolithic frontends, duplicated AI gateways.

## 18. AI Drift
**Rating: 4 — Severe drift.**
The second developer's AI agent completely rebuilt a Node.js backend from scratch instead of implementing the Source Engine into the existing Python backend.

## 19. MVP
MVP is: Scan URL $\rightarrow$ Cluster $\rightarrow$ Connect Repo $\rightarrow$ AST Source Match 1 File $\rightarrow$ Generate Patch $\rightarrow$ Diff.

## 20. Deferred Features
- Interactive Client Labs (Contrast Studio, ROI Calculator).
- Running `npm run build` inside a real docker sandbox (Too complex for MVP. Stick to simulated DOM patching or simple validation first).

## 21. Product Truth
See `docs/AI_CONTEXT/00_PROJECT_TRUTH.md`.

## 22. Next Micro-Step
Reconcile the backend into a single cohesive system by adopting the Python Engine (Stream A) as the master backend, and rewriting the Source Intelligence Engine to use proper AST/Tree-sitter parsing instead of the naive Node.js regex implementation.
