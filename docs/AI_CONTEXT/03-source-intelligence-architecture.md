# 03 SOURCE INTELLIGENCE ARCHITECTURE HANDOFF

## Task
Design the architectural boundary and contract for the production Source Intelligence Engine based on the results of the TSX AST feasibility spike. This task strictly forbade implementing production code to ensure architecture was fully decided before writing.

## Starting State
Stream A (Python) handles Orchestration, Playwright, and LLMs. Stream B (Node.js) contained a flawed prototype for source intelligence using regex. The feasibility spike proved that the TypeScript Compiler API in Node.js works flawlessly.

## Feasibility Evidence
Micro-Step 1 proved that:
- Native TSX AST parsing correctly extracts structural metadata from React components.
- The matcher correctly identifies exact matches.
- The matcher safely halts (`AMBIGUOUS`) when two components are indistinguishable, preventing dangerous hallucinated patches.

## Architecture Options Evaluated
1. **Python Module (Tree-sitter):** Simplifies operations but adds massive complexity by forcing the reinvention of TSX parsing in Python.
2. **Node Subprocess:** Slow and brittle for passing AST structures.
3. **Dedicated Node Service:** Microservice wrapper around the TypeScript Compiler API exposing a REST endpoint to the Python orchestrator.

## Contract: Input (SourceMappingRequest)
Source Intelligence accepts:
- `repositoryPath`: Path to the cloned repository.
- `commitSha`: Pinned revision hash.
- `runtimeEvidence`: The cluster finding from Axe-core (rule ID, HTML snippet, CSS selector).

## Contract: Output (SourceMappingResult)
Source Intelligence returns:
- `status`: Enum (`MATCHED`, `AMBIGUOUS`, `NOT_FOUND`).
- `candidates`: Ranked list of source components (File path, Tag name, Line/Column bounds, Score, extracted signals).

## Responsibility Boundary
- **Source Intelligence OWNS:** Parsing the static AST, matching runtime snippets to AST nodes, scoring candidates, and returning deterministic bounds.
- **Source Intelligence DOES NOT OWN:** Playwright execution, LLM code patching, Sandbox validation, or Repository git clone operations.

## Domain Models
- **RuntimeCluster:** Multiple identical DOM violations grouped by the Python engine.
- **SourceMappingRequest:** The contract payload requesting a source location.
- **SourceMappingResult:** The deterministic output of the matcher.
- **SourceCluster:** Not currently needed. The result of a successful `SourceMappingResult` essentially creates the bridge. The term `SourceCluster` is redundant and can be omitted.

## Matching Signals
- **Exact Tag Match:** (Mandatory)
- **CSS Classes:** (+2 points)
- **Literal Attributes:** (+1 point)
- **Dynamic Classes/Expressions:** (+1 point)

## Ambiguity
Ambiguity is handled as a first-class state. If two candidates score equally high, `status: "AMBIGUOUS"` is returned. Downstream systems MUST NOT automatically patch an ambiguous result to prevent regressions.

## Security
- **Repository Source:** Treated as untrusted. Source Intelligence ONLY parses text. It does not evaluate JS/TS code.
- **LLM Boundary:** The Source Intelligence Engine does NOT use an LLM. It is 100% deterministic code. This prevents prompt injection from malicious repo source code from hallucinating incorrect mappings.

## Module vs Service
**Decision:** Dedicated Node Service.
**Rationale:** The Python engine is superior for orchestration. The Node engine is superior for TSX AST parsing. Connecting them via REST API capitalizes on both strengths and requires the least reinventing of the wheel.

## Final Decision
Create `packages/source-intelligence` as a dedicated Node.js microservice wrapper around the TypeScript Compiler API logic built in the spike.

## Consequences
We must maintain two backend processes (Python FastAPI + Node/Fastify) for local development and deployment.

## Current State
Architecture decided. Contracts defined. The actual microservice is not yet implemented.

## Open Questions
- How should the Python engine authenticate the local Node.js microservice if deployed remotely?
- Should `AMBIGUOUS` results trigger an interactive user prompt, or just skip patching entirely?

## Next Micro-Step
Delete the legacy regex matcher in Stream B and initialize the production `packages/source-intelligence` microservice using the logic from `experiments/source-mapping`.
