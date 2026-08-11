# 10 - Sandbox Execution & Re-scan Verification

## Context

After an AI patch is generated (Micro-Step 7) and deterministically validated for safety/syntax (Micro-Step 8), the system must prove that the patch actually resolves the accessibility violation at runtime.

This document describes the implementation of the `SandboxExecutor` (Micro-Step 9).

## The Sandbox Execution Model

The `SandboxExecutor` is responsible for simulating the runtime environment. Its job is to take a validated source code repository, apply the patch, start the local application, run an accessibility scanner (Playwright + Axe), and deterministically verify the fix.

### Flow

1. **Workspace Isolation**: A fresh directory is created in the temp folder (`accessifix_sandbox_workspaces`).
2. **Snapshot Provisioning**: The pre-validated `SourceSnapshot` (which contains installed dependencies for MVP) is copied into the workspace.
3. **Patch Application**: The `PatchCandidate.unified_diff` is applied using `git apply --ignore-whitespace --ignore-space-change sandbox.patch`.
4. **App Startup**: The system searches for an open port and uses `npx vite --host 127.0.0.1 --port <port> --strictPort` to start the application.
5. **Readiness Probe**: The executor polls the local port using HTTP requests with timeouts until the server responds with HTTP 200.
6. **Axe Execution**: The `AxeScanner` attaches a headless Chromium browser using Playwright, navigates to the URL, injects `axe-core`, and extracts `Finding` objects.
7. **Verification**: The system compares the new findings against the `baseline_finding`. If the target rule ID no longer exists at the expected selectors, it is marked `VERIFIED`. Otherwise, it is `NOT_VERIFIED`.
8. **Teardown**: The entire process tree (Vite, node, etc.) is terminated gracefully. If that fails, it is forcefully killed. The workspace directory is then completely removed.

## Security Boundaries

- **Untrusted Runtime**: The source code is executed in an isolated directory.
- **Process Cleanup**: The executor heavily utilizes `psutil` to recursively terminate all child processes spawned by Vite. This ensures no rogue dev servers are left running.
- **Controlled Dependencies**: For this MVP phase, `npm install` is explicitly skipped. We assume the repository snapshot already contains the required `node_modules`.

## Testing the Fix

The system was verified against a `React/Vite` fixture located at `experiments/source-mapping/fixture`. 
The `test_real_end_to_end_fixture_verification` proves the entire flow works end-to-end:
1. React fixture starts with a broken `image-alt` tag.
2. The Patch is applied.
3. Vite starts the app.
4. Playwright scans it.
5. `image-alt` no longer reports an error -> `VERIFIED`.

## Next Steps

With the deterministic sandbox verification complete, we have achieved end-to-end closure on the patch pipeline:
Runtime Error -> Repo -> Source Mapping -> Patch -> Validation -> Sandbox -> Verified Fix.

The next micro-steps involve deploying this robust pipeline into production, integrating with GitHub for automated Pull Request generation, and implementing multi-repository authentication.
