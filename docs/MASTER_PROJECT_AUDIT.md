# ACCESSIFIX — MASTER PROJECT AUDIT & RECONCILIATION

## IF I WERE THE FOUNDERS, WHAT WOULD I NEED TO KNOW?

### 1. What did we actually build?
A powerful, deterministic accessibility clustering engine that successfully groups hundreds of runtime DOM violations into single, actionable components, integrated with Playwright and Axe-core.

### 2. What did Developer A build?
Developer A built `accessifix-engine` (Python/FastAPI) and `landing-page-v1`. This stream contains the actual, robust Playwright integration, the highly effective deterministic clustering algorithm, the SQLite database, and a simulated DOM patch validator.

### 3. What did Developer B build?
Developer B built `lexical-main` (Node.js/TypeScript). This stream attempted to build the "Source Intelligence" engine. It successfully downloads GitHub Zipballs, but it completely fails at accurate source code mapping because it uses naive regex/grep text matching (e.g., `line.includes('id="btn"')`) rather than real AST parsing.

### 4. What should be combined?
The GitHub Zipball downloader from Stream B should be ported into the robust Python infrastructure of Stream A.

### 5. What should not be combined?
Do NOT combine Stream B's naive regex source matching engine. It is a severe technical debt trap that will lead to inaccurate code patches. Do NOT combine the two backend APIs; abandon the Node.js backend.

### 6. What is genuinely impressive?
The deterministic DOM clustering algorithm in Stream A. By extracting structural fingerprints, it genuinely reduces 400 violations into 1 root cause. This is a massive product differentiator.

### 7. What is accidental complexity?
The massive 110KB monolithic `script.js` frontend that tries to manage application state, API polling, interactive charts, and multiple unrelated "labs" all in one global scope.

### 8. What is currently fake, mocked, or simulated?
- **Source Mapping**: Stream B's mapping is functionally simulated/naive because it uses text grep instead of AST mapping.
- **Sandbox**: The patch validation does not spin up a real Docker container or run a build. It simply injects the patch string into a static virtual DOM snippet and re-runs Axe.

### 9. What is the strongest technical differentiator?
Deterministic Runtime DOM Clustering.

### 10. What is the strongest product differentiator?
"Fix the Source, Not the Symptom." Translating raw accessibility noise directly into actionable Git PRs for developers.

### 11. What is the biggest risk?
False positives in the Source Code Mapping phase. If the system incorrectly maps a DOM cluster to the wrong React component, the generated AI patch will break the application when applied.

### 12. What should we stop doing?
Stop building dual backends (Python vs. Node). Stop adding non-core client-side UI labs (Contrast calculators). Stop trying to match source code using Regex.

### 13. What should we preserve?
The Python FastAPI backend architecture and its robust clustering/orchestrator logic.

### 14. What should we build next?
A dedicated AST/Tree-sitter module (either in Python or as a dedicated Node microservice) to accurately map DOM elements to React/Vue source components. 

### 15. What should we NOT build?
Do not build full dockerized CI/CD sandbox builds yet. Stick to simulated DOM validations until the Source Mapping is flawless.

### 16. Is the proposed Runtime $\rightarrow$ Source $\rightarrow$ Patch $\rightarrow$ Verify workflow achievable with the current codebase?
**No.** The current codebase lacks the capability to confidently and accurately map a DOM node to a source file via AST. It only fakes it via text search. The workflow is achievable only once true Tree-sitter intelligence is added.

### 17. What is the shortest path to a convincing working MVP?
1. Port Repo Downloader to Python.
2. Implement Python Tree-sitter for React/TSX.
3. Hook the AST mapper to the existing Python clustering engine.
4. Modularize the existing `script.js` into a minimal React frontend.

### 18. What is the shortest path to a strong hackathon demo?
Ensure the "Interactive Demo" in the landing page (which looks amazing) successfully hits the Python backend. For the "Source Mapping", manually hardcode a flawless demonstration of exactly ONE complex component fix, clearly explaining to judges that AST scaling is the post-hackathon roadmap.

---

## Final Recommendation: NEXT MICRO-STEP
Reconcile the backend into a single cohesive system by adopting the Python Engine (Stream A) as the master backend, discarding the Node.js backend entirely, and beginning the implementation of a true AST/Tree-sitter parsing module for accurate source mapping.
