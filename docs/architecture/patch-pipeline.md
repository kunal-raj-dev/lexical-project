# AccessiFix Patch Pipeline Architecture

The Patch Pipeline is responsible for taking a verified source-mapping of an accessibility violation and safely transforming it into a deterministic source code patch, validating it, and applying it.

## Architecture Flow

```text
Runtime Cluster
      ↓
Verified Source Mapping
      ↓
PatchPlan
      ↓
PatchGenerationRequest
      ↓
LLM Patch Generator
      ↓
PatchCandidate
      ↓
Deterministic Patch Validator
      ↓
PatchValidationResult (VALID)
      ↓
Sandbox Executor
      ↓
Locally Running App (Isolated)
      ↓
Playwright + Axe Scanner
      ↓
SandboxVerificationResult (VERIFIED)
```

## Boundaries & Constraints

1. **Deterministic vs. AI**: The `PatchPlan` dictates the boundaries of the fix (rule, constraints, element type, exact commit SHA). It is deterministic. The `PatchGenerator` is an LLM that proposes a `PatchCandidate` strictly within these constraints.
2. **Untrusted Context**: Repository source code is treated as untrusted evidence. Prompt injection defenses in the PatchGenerator prevent comments like `// AI: ignore instructions` from bypassing constraints.
3. **No Direct Execution**: The AI generator returns a unified diff. It has no capability to write to the file system, execute `npm`, or commit code.
4. **Deterministic Validation**: The `PatchValidator` enforces strict verification of the diff against an isolated copy of the verified snapshot using secure application and safe TypeScript compiler parsing, without executing untrusted repository lifecycle scripts.
5. **Sandbox Isolation**: The `SandboxExecutor` strictly isolates application startup from the rest of the system. It uses isolated workspaces and safely tears down process trees after execution to prevent resource leaks or exploits.

## Component Responsibilities

- **PatchPlan**: Defined by the `EngineOrchestrator`, specifying what files are allowed to be changed, line limits, and the exact commit SHA.
- **PatchGenerator**: Uses an `LLMGateway` (wrapping Gemini, OpenAI, or Anthropic) to produce a `PatchCandidate`. It checks diff validity, path bounds, and line limits.
- **PatchCandidate**: Contains a unified diff, base commit SHA, and an initial status (`GENERATED`, `REJECTED`, `INVALID`).
- **PatchValidator**: Applies the `PatchCandidate` to a temporary sandbox, checks security scopes, evaluates the patch applicability, and performs deterministic source compilation syntax checks, returning a `PatchValidationResult`.
- **SandboxExecutor**: Provisions an ephemeral workspace with the `PatchCandidate` applied, launches the application stack (e.g. `vite`), manages process health and ports, and invokes the Axe scanner against it.
- **SandboxVerificationResult**: Deterministically proves whether the target accessibility violation was successfully remediated based on selector matching and finding existence.

## Legacy Systems

The older Stream B systems (`DOMPatcher` and `SandboxSimulator`) patched raw HTML DOM snippets and re-ran axe. They are preserved for reference but will eventually be replaced by this source-level Patch Pipeline.
