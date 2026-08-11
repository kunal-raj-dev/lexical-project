# MICRO-STEP 4: Python -> Node Source Intelligence Integration

## 1. Task
Integrate the Python FastAPI Engine (`accessifix-engine`) with the new Node.js Source Intelligence Service by building an HTTP client and orchestrating it securely without replacing the legacy regex matcher in Stream B.

## 2. Starting State
Before this step, the Python engine (`accessifix-engine`) had absolutely **no source mapping logic or stub**. It processed deduplication -> scoring -> clustering -> AI fix generation. The legacy regex matcher only existed in Stream B (`lexical-main`), isolated from the Python orchestration.

## 3. Python Client
Created `SourceIntelligenceClient` located at:
`accessifix-engine/engine/source_intelligence/client.py`

This client is strictly an HTTP adapter and does not parse TSX or run business rules.

## 4. HTTP Contract
The client uses the exact contract defined by the Node service:
```json
{
  "repositoryPath": "/path/to/repo",
  "commitSha": "abc123...",
  "runtimeEvidence": {
    "ruleId": "image-alt",
    "targetSelector": "img.product-image",
    "htmlSnippet": "<img class=\"product-image\" src=\"/placeholder.jpg\">"
  }
}
```

## 5. Configuration
Configured via the `SOURCE_INTELLIGENCE_URL` environment variable. Defaults to `http://localhost:8001`.

## 6. Error Handling
The client implements explicit exception classes:
- `SourceIntelligenceConnectionError`: When Node is unreachable.
- `SourceIntelligenceTimeoutError`: When Node fails to respond in time (e.g. 5.0s).
- `SourceIntelligenceAPIError`: When Node returns a 4xx/5xx HTTP error.
- `SourceIntelligenceMalformedResponseError`: When JSON parsing fails.

## 7. Integration
Since there was no Python mock to replace, the `SourceIntelligenceClient` was orchestrated directly into `EngineOrchestrator.process_scan()` between step 4 (Enrichment) and step 5 (Prioritization). The mapping outcome is cleanly injected into the `cluster.likely_root_cause` for use by the Fix Generator context builder.

## 8. Tests
- **Python Client E2E Tests**: `accessifix-engine/tests/integration/test_source_intelligence_client.py` - PASS
- **Orchestration Integration Test**: `accessifix-engine/tests/integration/test_orchestrator_source_mapping.py` - PASS

## 9. Test Matrix

| Test | Python Client | Node Service | Expected Result | Actual Result | Status |
|------|---------------|--------------|-----------------|---------------|--------|
| Case 1 | Yes | Yes (Real HTTP) | MATCHED (ProductCard.tsx) | MATCHED | PASS |
| Case 2 | Yes | Yes (Real HTTP) | MATCHED (PrimaryButton.tsx) | MATCHED | PASS |
| Case 3 | Yes | Yes (Real HTTP) | MATCHED (SecondaryButton.tsx) | MATCHED | PASS |
| Case 4 | Yes | Yes (Real HTTP) | MATCHED (DynamicLink.tsx) | MATCHED | PASS |
| Case 5 | Yes | Yes (Real HTTP) | AMBIGUOUS | AMBIGUOUS | PASS |
| Node unavailable | Yes | No | Explicit failure (Timeout/Connection) | Explicit failure | PASS |
| Invalid request (Security Traversal) | Yes | Yes (Real HTTP) | Explicit failure (HTTP 403) | Explicit failure (HTTP 403) | PASS |

## 10. Security
Verified that the Node service rejects path traversals (HTTP 403) and that the Python client bubbles this up accurately as `SourceIntelligenceAPIError` instead of crashing silently.

## 11. Known Limitations
- Commit SHA verification is currently mocked (`mock-sha`) because repository checkout functionality doesn't exist yet.
- Target selector abstraction mismatch: In Case 2, the AST correctly mapped `button.btn-primary` to the abstracted `PrimaryButton.tsx` instead of `ProductCard.tsx`. Cross-file abstraction mapping will require more advanced static analysis.

## 12. Files Changed
- `accessifix-engine/engine/source_intelligence/models.py` (NEW)
- `accessifix-engine/engine/source_intelligence/exceptions.py` (NEW)
- `accessifix-engine/engine/source_intelligence/client.py` (NEW)
- `accessifix-engine/engine/source_intelligence/__init__.py` (NEW)
- `accessifix-engine/tests/integration/test_source_intelligence_client.py` (NEW)
- `accessifix-engine/tests/integration/test_orchestrator_source_mapping.py` (NEW)
- `accessifix-engine/engine/orchestrator/orchestrator.py` (Modified - orchestrated client)

## 13. Files Intentionally Not Changed
- Legacy Regex matcher (`lexical-main/...`)
- Python orchestrator core algorithm (dedup, AI generation)
- GitHub integration
- Patch Engine
- Sandbox

## 14. Current Architecture

```text
Python (EngineOrchestrator)
   ↓
Source Intelligence Client (Python)
   ↓ HTTP
Node Source Intelligence
   ↓
AST Matcher
```

## 15. Proven vs Unproven
**PROVEN**:
- Python HTTP Client correctly serializes requests to Node and catches HTTP errors.
- Real AST matching correctly responds across local TCP loopback.
- Python Orchestrator successfully uses Source Intelligence when repository context is available.

**UNPROVEN**:
- GitHub -> pinned commit -> Source intelligence workflow end-to-end
- Automated fix generation based directly on the returned Source Mapping metadata (currently it's just appended to the context).

## 16. Next Micro-Step
**RECOMMENDED NEXT MICRO-STEP**: Implement GitHub repository acquisition (clone or download archive) and integrate it with the Orchestrator, allowing the system to use real repository coordinates instead of the local fixture folder.
