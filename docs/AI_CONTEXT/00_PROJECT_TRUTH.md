# ACCESSIFIX PRODUCT TRUTH v1

### Product
AccessiFix is an AI-powered accessibility engineering system. It does not just scan for violations; it clusters them, links them to source code components, generates targeted patches, and deterministically verifies the fix in a sandbox environment before merging.

### Primary User
Software Engineers and Front-End Developers who are tasked with resolving accessibility (WCAG) debt across large codebases but lack the time or specialized knowledge to manually hunt down every DOM violation and write the correct ARIA/HTML patch.

### Problem
Traditional accessibility scanners (Lighthouse, Axe extensions) output overwhelming lists of hundreds of DOM violations (e.g., "412 images missing alt text"). Fixing these manually one-by-one consumes massive amounts of engineering hours because developers must map rendered DOM nodes back to the underlying shared source components (e.g., `src/components/Image.tsx`).

### Core Insight
90% of accessibility violations on modern web applications are duplicates caused by a small handful of shared UI components. By clustering runtime violations and mapping them to their shared source component, fixing a single file can resolve hundreds of page-level errors instantly.

### Value Proposition
"Fix the source, not the symptoms." AccessiFix converts 400+ runtime violations into 1 actionable Pull Request by tracing errors directly to the source code component, generating a verified patch, and proving it works.

### Core Workflow
1. **Website Scan**: Headless browser extracts runtime DOM accessibility violations.
2. **Unified Findings**: Axe-core, Lighthouse, and custom SEO rules are normalized.
3. **Root-Cause Clustering**: Violations sharing the same DOM structure/rule are grouped.
4. **Source Intelligence**: Connect to GitHub, pin commit, and parse AST to map the runtime cluster to the exact source component file.
5. **Specialized Patch**: AI generates a valid syntax patch for the source file.
6. **Sandbox Verification**: The patch is applied in an isolated environment.
7. **Re-Scan**: The headless browser confirms the violation is gone without regressions.

### Core Technical Differentiator
The "Runtime $\rightarrow$ Source Mapping" and "Sandbox Re-scan Verification". Generating an AI fix is trivial; deterministically proving that the fix resolves the WCAG violation in the actual application source code is the unfair advantage.

### MVP
The smallest complete experience that proves the thesis is:
1. Scan a live URL.
2. Cluster findings.
3. Connect a public GitHub repository.
4. Match 1 cluster to 1 source file (using AST/Tree-sitter).
5. Generate an AI patch.
6. Display a visual code diff.
7. (Optional for MVP boundary: Simulated validation if full sandbox is too complex, but must be clearly marked as simulated).

### Non-MVP / Deferred Features
- Billing, Auth, Multi-tenant orgs.
- Client-side interactive labs (Contrast Studio, ROI Calculator, Palette Studio).
- Advanced CI/CD pipeline integration.
- Full application build-and-run sandbox (rely on targeted component rendering or simulated DOM patching for V1).

### Current Architecture
- **Stream A (Python FastAPI)**: Robust runtime scanning (Playwright + Axe), clustering, mocked LLM fallback, SQLite storage.
- **Stream B (Node.js/Express)**: Experimental repository downloader and naive regex-based source matching.
- **Frontend**: Monolithic 110KB Vanilla JS (`script.js`).

### Current Working Capabilities
- Playwright headless URL crawling and Axe-core extraction.
- Deterministic runtime DOM clustering.
- Simulated/Mocked AI patch generation.
- Simulated validation (DOM-level patch execution in Playwright).

### Current Missing Capabilities
- **True Source Intelligence**: AST/Tree-sitter parsing is completely missing. Stream B uses naive regex grep matching.
- **Full Sandbox**: Real repository cloning, building, patching, and running is missing.
- **Clean Frontend**: The frontend is a monolithic Vanilla JS file that needs modularization.

### Biggest Technical Risk
**Runtime $\rightarrow$ Source Mapping**. Reliably mapping a minified, compiled production DOM element back to its exact JSX/TSX source component without source maps is extremely difficult. The current regex implementation (Stream B) is fragile and will produce false positives.

### Biggest Product Risk
Promising "Verified Source Patches" but only delivering "Simulated DOM Patches". If developers apply a patch and the build breaks, trust is lost immediately.

### Biggest Opportunity
Successfully implementing Tree-sitter AST parsing to establish 100% confidence in the Source Mapping phase.

### What We Must Protect
The deterministic runtime clustering algorithm (Stream A). It successfully groups violations by DOM structure and reduces noise significantly before AI is even involved.

### What We Must Stop Doing
- Stop adding non-core client-side interactive labs to the frontend.
- Stop writing naive regex parsers for source code; we must adopt AST/Tree-sitter.
- Stop allowing dual-stack drift (Python vs Node.js). Pick one primary engine language.
