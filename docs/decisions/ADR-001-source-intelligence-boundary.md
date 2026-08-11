# ADR 001: Source Intelligence Boundary

## Context
AccessiFix requires the ability to map compiled, minified runtime DOM elements (e.g., HTML snippets with classes) back to the exact source-code files (e.g., TSX components) that generated them. The project currently has two unmerged backends: 
- Stream A (Python): Handles Playwright execution, Axe-core scanning, LLM integration, and DOM clustering.
- Stream B (Node.js): Contains an experimental, flawed prototype for source intelligence that uses naive Regex text matching to find components.

A feasibility spike proved that the native TypeScript Compiler API provides 100% precision for TSX parsing and safely traps ambiguous edge cases. The decision is how to integrate this TypeScript AST parsing capability into the broader AccessiFix architecture.

## Options Evaluated
1. **Option A: Python Process / Module.** Rebuild the AST parsing logic in Python using Tree-sitter, allowing a single unified monolithic backend.
2. **Option B: Node/TypeScript Library.** Create a Node.js library that the Python backend calls via shell `subprocess`.
3. **Option C: Dedicated Node/TypeScript Service.** Stand up a dedicated Node.js microservice (`packages/source-intelligence`) that exposes a REST API for the Python Orchestrator to consume.

## Decision
**We chose Option C: Dedicated Node/TypeScript Service.**

## Rationale
The TypeScript Compiler API natively handles the immense complexity of modern React TSX syntax, dynamic template literals, and JSX attributes with perfect fidelity. While Option A (Python monolith) is operationally simpler, attempting to rebuild a perfect TSX parser in Python using Tree-sitter introduces massive technical risk and unnecessary development overhead. Option B (subprocess shelling) introduces latency overhead when passing massive AST JSON payloads between processes. Option C leverages the existing strengths of both ecosystems: Python excels at Playwright automation and LLM orchestration, while Node.js flawlessly handles TypeScript AST manipulation.

## Consequences
**Benefits:**
- 100% precision in TSX parsing.
- Clear separation of concerns (Source Intelligence is fully decoupled from Remediation/Scanning).
- Protects the deterministic matching logic from prompt injection (No LLM in the parsing loop).

**Costs/Risks:**
- Operational complexity increases (must run and monitor two backend processes).
- Increased deployment overhead (Docker Compose required).

## Rejected Alternatives
- **Regex Parsing (Stream B Legacy):** Rejected because it completely fails on multi-line JSX, dynamic template literals, and cannot deterministically differentiate between identically named tags in different contexts.
- **Python Tree-sitter (Option A):** Rejected due to the high development cost of achieving parity with the native TypeScript Compiler API.
