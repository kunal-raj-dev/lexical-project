# Source Intelligence Architecture

## 1. Problem
AccessiFix receives runtime accessibility violations from Playwright + Axe-core. These violations consist of compiled, minified HTML DOM snippets (e.g., `<button class="btn-primary">`). To automatically patch the codebase, AccessiFix must map these runtime DOM snippets back to the exact source-code component (e.g., `src/components/PrimaryButton.tsx`) that generated them. The system needs a deterministic, reliable way to bridge the gap between runtime execution and static source code.

## 2. Responsibilities
The Source Intelligence Engine OWNS:
- Accepting a deterministic source snapshot (GitHub Repository URL + Commit SHA).
- Parsing source code into an Abstract Syntax Tree (AST).
- Extracting static JSX/HTML elements, attributes, and structural tokens.
- Matching runtime DOM evidence against the extracted source tokens.
- Scoring and ranking candidate source components.
- Identifying and reporting `AMBIGUOUS` ties when multiple source components could have generated the identical runtime snippet.
- Returning precise source code bounds (file path, line numbers) for the winning candidate.

## 3. Non-Responsibilities
The Source Intelligence Engine DOES NOT OWN:
- **Runtime Scanning:** Playwright execution, Axe-core scanning, and DOM extraction belong to the Python Orchestrator.
- **Root-Cause Clustering:** Grouping multiple identical runtime violations belongs to the Python Orchestrator.
- **LLM Remediation / Patch Generation:** Creating code fixes belongs to the Fix Agent. Source Intelligence only produces evidence.
- **Validation / Sandbox:** Verifying if a patch compiles or fixes the issue belongs to the Sandbox.
- **GitHub Authentication:** Repository acquisition and auth token management should be handled upstream. Source Intelligence expects the repository to be available locally or securely accessible without managing user sessions.

## 4. Data Flow
```text
RuntimeFinding
      ↓
RuntimeCluster
      ↓
SourceMappingRequest
      ↓
SourceCandidate[]
      ↓
SourceMappingResult
      ↓
SourceCluster
      ↓
PatchRequest
      ↓
PatchCandidate
      ↓
ValidationResult
```

## 5. Canonical Domain Model

### SourceMappingRequest
Answers: "Here is an immutable source repository and a runtime accessibility cluster. Find the most likely source locations responsible for this runtime issue."
```json
{
  "repositoryPath": "/tmp/repos/user-org/repo-name",
  "commitSha": "a1b2c3d4e5f6...",
  "runtimeEvidence": {
    "ruleId": "image-alt",
    "targetSelector": "img.product-image",
    "htmlSnippet": "<img class=\"product-image\" src=\"/img.jpg\">"
  }
}
```

### SourceMappingResult
Answers: "Here are the deterministic results of the source matching process."
```json
{
  "status": "MATCHED", // Enum: MATCHED, AMBIGUOUS, NOT_FOUND
  "findingId": "image-alt",
  "candidates": [
    {
      "file": "src/components/ProductCard.tsx",
      "component": "ProductCard",
      "element": "img",
      "sourceRange": { "line": 15, "column": 5 },
      "score": 3,
      "signals": [
        "+ tag match: img",
        "+ class match: product-image",
        "+ attribute match: src present"
      ]
    }
  ],
  "parserMetadata": {
    "filesScanned": 42,
    "elementsIndexed": 305
  }
}
```

## 6. Matching Signals

| Signal | Runtime Available? | Source Available? | Reliability | Used for Ranking? | Limitations |
| ------ | ------------------ | ----------------- | ----------- | ----------------- | ----------- |
| Exact Tag Match | Yes | Yes | High | Mandatory Filter | Cannot distinguish same tags. |
| CSS Classes | Yes | Yes (often dynamic) | Medium | Yes | Source classes may be obfuscated or dynamically interpolated. |
| Literal Attributes | Yes (e.g. `type="submit"`) | Yes | High | Yes | Often passed via props (`{...props}`) making static detection impossible. |
| ID Attribute | Yes | Yes | Very High | Yes | Rarely hardcoded in modern component architectures. |
| Parent Component | No (Usually) | Yes | Low | No | Runtime DOM loses component boundaries unless React DevTools are used. |

## 7. Ambiguity Model
Ambiguity is a first-class citizen. 

- **MATCHED:** A single candidate has the highest ranking score. Downstream systems can proceed to generate an LLM patch.
- **AMBIGUOUS:** Two or more candidates share the identical highest ranking score. Downstream systems MUST NOT automatically apply a patch, as it risks modifying the wrong file. The system should request human review or trigger deeper traversal.
- **NOT_FOUND:** No source components matched the runtime evidence. Downstream systems should not attempt patching.

*Note: Score $\neq$ Confidence. A score of "3" simply means 3 static signals matched. It does not mean "30% probability".*

## 8. Security Boundary
- **Repository Source:** Untrusted. Source Intelligence must not execute any code from the target repository. It only reads and statically parses files.
- **Runtime HTML:** Untrusted. Could contain injected payloads. The AST parser must safely tokenize strings without evaluating them.
- **LLM Boundary:** Source Intelligence is deterministic. It does not use an LLM to guess. It outputs structured JSON. This prevents prompt injection from the repository source from affecting the mapping process.

## 9. Testing Strategy
- **Unit Testing:** Provide raw TSX strings and test extraction of classes, tags, and dynamic attributes.
- **Integration Testing:** Run the matcher against the controlled `experiments/source-mapping/fixture` to ensure it correctly identifies EXACT MATCH and AMBIGUOUS cases.
- **E2E Testing:** Handled by the Python Orchestrator calling the Node.js API.

## 10. Module vs Service Decision
**Recommendation: Dedicated Node/TypeScript Service (Option C)**

- **Tradeoff:** Increases operational complexity by requiring two runtimes (Python + Node.js).
- **Justification:** The core AccessiFix pipeline (Orchestrator, Playwright, LLM gateway) is robustly built in Python. However, accurately parsing modern TSX/React requires the native TypeScript Compiler API. Attempting to rebuild a perfect TSX AST parser in Python (via Tree-sitter) is a massive technical risk and reinvention of the wheel. A dedicated Node.js microservice (`localhost:8001/source-intelligence`) exposes a simple REST contract to the Python engine, maximizing the strengths of both ecosystems.

## 11. Migration Strategy
1. Delete the legacy `source-matcher.service.ts` (Regex implementation) from Stream B.
2. Extract the TypeScript Compiler API logic from the feasibility spike into `packages/source-intelligence`.
3. Wrap it in a lightweight Fastify/Express server.
4. Update the Python `accessifix-engine` to POST `SourceMappingRequest` payloads to the new Node.js service.
