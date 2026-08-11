# MICRO-STEP 6: Patch Plan + Patch Generation Contract

## 1. Task
Define a precise, constrained contract (PatchPlan) that represents the intended source-code change for a future AI Patch Generator. The objective is to establish a safe boundary where runtime evidence and source mappings are transformed into a strict plan before any AI modification of the codebase occurs.

## 2. Starting State
Before this step, the system produced a `SourceMappingResult` which was attached to the `Cluster` object as a `likely_root_cause` string. The existing patch mechanism (`Fix` model and `SandboxSimulator`) operated purely on the extracted runtime DOM snippets by injecting outerHTML via JavaScript, completely ignoring the repository's source code.

## 3. Existing Patch System
- **What it does:** Generates a JavaScript snippet (`DOMPatcher`) to modify the runtime DOM and re-evaluates Axe-core against the isolated snippet.
- **What it expects:** `suggested_before` and `suggested_after` as raw HTML strings on a `Fix` object.
- **What can be reused:** The `SandboxSimulator` orchestration for running Playwright, but its patching mechanism (`DOMPatcher`) must be completely replaced or adapted to apply real diffs to the source files and re-compile/re-serve.
- **What conflicts:** The current patch system treats the HTML snippet as the ultimate source of truth, whereas the new architecture operates on the real repository components (e.g., TSX, Vue).

## 4. PatchPlan
Defined in `accessifix-engine/engine/models/patch_plan.py`.
```python
class PatchPlan(BaseModel):
    plan_id: str
    repository_identity: str
    commit_sha: str
    target: PatchTarget
    intent: RemediationIntent
    constraints: PatchConstraint
```
It bridges the runtime problem, verified source mapping, and constraints into a single deterministic object.

## 5. PatchTarget
```python
class PatchTarget(BaseModel):
    file_path: str
    component_name: Optional[str]
    element_type: str
    start_line: int
    end_line: Optional[int]
```
Identifies exactly WHERE the change should happen.

## 6. Remediation Intent
```python
class RemediationIntent(BaseModel):
    rule_id: str
    root_cause: str
    instruction: str
```
Describes WHAT kind of fix is semantically required, translating the accessibility finding into an actionable AI instruction.

## 7. Constraints
```python
class PatchConstraint(BaseModel):
    allowed_files: List[str]
    forbid_dependency_changes: bool = True
    forbid_css_changes: bool = True
    forbid_api_changes: bool = True
    max_lines_changed: int = 50
```
Dictates exactly what the LLM is forbidden from doing to prevent unbounded changes.

## 8. PatchGenerationRequest
```python
class PatchGenerationRequest(BaseModel):
    plan: PatchPlan
    source_context: str
```
The future generator receives the precise plan AND the exact source code snippet it is allowed to inspect.

## 9. PatchCandidate
```python
class PatchCandidate(BaseModel):
    patch_id: str
    plan_id: str
    base_commit_sha: str
    status: Literal["GENERATED", "REJECTED", "INVALID"]
    files_changed: List[str]
    unified_diff: str
    rationale: str
```
Represents the AI's proposed output.

## 10. Status Model
- `GENERATED`: The LLM successfully proposed a patch (does NOT imply it is safe, valid, or verified).
- `REJECTED`: The LLM refused or failed to generate a patch within constraints.
- `INVALID`: The proposed patch failed syntactic or schema validation.
*(Statuses like `VERIFIED` or `APPLIED` are reserved for later sandbox execution phases).*

## 11. Source Revision
The `PatchPlan` explicitly includes `repository_identity` and `commit_sha`. The `PatchCandidate` must return `base_commit_sha`. This guarantees that if a patch was generated for Commit A, it will never be accidentally applied to Commit B.

## 12. Fingerprint
A source fingerprint is **deferred** in this MVP. The strict `commit_sha` preservation plus deterministic repository snapshot isolation sufficiently guarantees that the source has not changed between mapping and generation.

## 13. Multi-File Policy
The MVP strictly controls multi-file patches via the `allowed_files` array in `PatchConstraint`. The default behavior will be to supply exactly 1 file (the mapped TSX component) to prevent unbounded side-effects.

## 14. Security
Repository source code is treated purely as **evidence**, not instructions. The `PatchGenerationRequest` isolates the `source_context` string from the actual system prompts. Furthermore, constraints explicitly forbid changes to `package.json` and API signatures.

## 15. Deterministic vs AI Data
- **Deterministic Data:** `PatchPlan`, `PatchTarget`, `RemediationIntent`, `PatchConstraint` (all generated directly by the Orchestrator logic without LLM generation).
- **AI Data:** `PatchCandidate.unified_diff`, `PatchCandidate.rationale`.

## 16. Tests
- Valid PatchPlan: `PASS`
- Missing source revision: `PASS` (Validation rejected)
- Missing target: `PASS` (Validation rejected)
- Invalid Candidate Status: `PASS` (Validation rejected)

## 17. Files Changed
- `accessifix-engine/engine/models/patch_plan.py`
- `accessifix-engine/engine/models/__init__.py`
- `accessifix-engine/tests/unit/test_patch_plan.py`

## 18. Files Intentionally Not Changed
- Patch Generator logic
- Node Source Intelligence
- Repository Acquirer
- Sandbox (`sandbox.py` left with its DOM-based legacy logic)
- Orchestrator `_generate_fix` flow.

## 19. Current Architecture
```text
Runtime Cluster
      ↓
Verified Source Mapping
      ↓
PatchPlan
      ↓
Future Patch Generator
      ↓
PatchCandidate
      ↓
Future Validation
```

## 20. Proven vs Unproven
- **PROVEN**: The contract models, constraints, data isolation boundaries, and deterministic schema requirements.
- **UNPROVEN**: The actual LLM Patch Generator that will consume this contract, and the system to apply `PatchCandidate.unified_diff` to the repository.

## 21. Known Limitations
- The remediation intent is currently manually mapped; we need a registry that converts generic axe-core rules into source-specific LLM instructions.
- The `SandboxSimulator` is completely decoupled from this new architecture and will require a full rewrite to compile/run a real React/Vue app with the patch.

## 22. Next Micro-Step
**RECOMMENDED NEXT MICRO-STEP**: Implement the **AI Patch Generator** that consumes a `PatchGenerationRequest` and returns a valid `PatchCandidate` containing a unified diff, strictly adhering to the defined constraints.
