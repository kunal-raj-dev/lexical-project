# 02 SOURCE MAPPING FEASIBILITY

## Task
Determine whether AccessiFix can reliably map ONE real runtime accessibility finding to ONE correct source-code component/file in a controlled React application using AST source intelligence.

## Starting State
The existing legacy Source Intelligence Engine in Stream B (Node.js) used naive regex text grepping (`line.includes('id="btn"')`). This was highly fragile, generated many false positives on repeated components, and lacked contextual awareness of JSX bounds. 

## Hypothesis
By using true AST parsing (via the native TypeScript Compiler API for TSX) combined with heuristic scoring of runtime evidence (tags, classes, literal attributes, and dynamic expression structures), we can accurately isolate the source component responsible for a runtime accessibility violation, and correctly identify when the evidence is too ambiguous to make a safe patch.

## Fixture
A controlled Vite+React application (`experiments/source-mapping/fixture/`) was created with intentional accessibility violations designed to test specific edge cases:
- `ProductCard.tsx`: Basic missing `alt`.
- `Gallery.tsx`: Repeated mapping (renders `ProductCard` 3 times).
- `PrimaryButton.tsx` / `SecondaryButton.tsx`: Structurally similar components distinguishable only by CSS class names.
- `DynamicLink.tsx`: Missing accessible name, but the runtime `className` is generated dynamically using template literals.
- `ProfileImage.tsx` / `BannerImage.tsx`: Two distinct components with identical static JSX signatures (`<img className="ambiguous-image" src={src} />`).

## Ground Truth
1. `<img class="product-image" src="/placeholder1.jpg">` $\rightarrow$ `ProductCard.tsx`
2. `<img ... src="/gallery1.jpg">` $\rightarrow$ `ProductCard.tsx`
3. `<button class="btn-primary">` $\rightarrow$ `PrimaryButton.tsx`
4. `<button class="btn-secondary">` $\rightarrow$ `SecondaryButton.tsx`
5. `<a class="link external-link">` $\rightarrow$ `DynamicLink.tsx`
6. `<img class="ambiguous-image" src="/profile.jpg">` $\rightarrow$ AMBIGUOUS (Could be `ProfileImage.tsx` or `BannerImage.tsx`)

## Runtime Evidence
Playwright and Axe-core ran against the local fixture to produce real Axe findings, capturing the exact HTML snippet, CSS selector, rule ID, and impact score that the production engine would receive.

## Parser
The **TypeScript Compiler API** (`import ts from 'typescript'`) was used instead of raw C-bindings for `tree-sitter`. The TypeScript AST is the industry standard for TSX parsing, natively handles all edge cases of React, and perfectly extracts tags, attributes, string literals, and template expression structures.

## Source Index
The matcher extracted the following for every JSX element:
- File path
- Enclosing component name
- Tag name
- Attributes (classified as `literal`, `dynamic`, or `boolean`)
- Source location (Line + Column)

## Matching Strategy
Runtime HTML snippets were parsed for tag names and class tokens. The matcher iterated over the AST index and scored candidates based on:
1. Exact tag match (Mandatory filter).
2. Class token match (+2 points per matching class, +1 if class is dynamic structure).
3. Attribute presence matching (+1 point).

If the top two candidates tied for the highest score, the system rejected the match and threw an `AMBIGUOUS` flag to prevent hallucinated patches.

## Evaluation

| Case | Runtime Finding | Expected Source | Predicted Source | Result | Score | Reason |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| 1. Simple Unique | `<img class="product-image">` | `ProductCard.tsx` | `ProductCard.tsx` | **EXACT MATCH** | 3 | Tag, class, and attribute structure matched perfectly. |
| 2. Repeated Component | `<img src="/gallery1.jpg">` | `ProductCard.tsx` | `ProductCard.tsx` | **EXACT MATCH** | 3 | Handled 3 instances gracefully, pointing to the same source. |
| 3. Similar Elements | `<button class="btn-primary">` | `PrimaryButton.tsx` | `PrimaryButton.tsx` | **EXACT MATCH** | 2 | Successfully distinguished from `SecondaryButton.tsx`. |
| 4. Dynamic Attribute | `<a class="link external-link">` | `DynamicLink.tsx` | `DynamicLink.tsx` | **EXACT MATCH** | 2 | Matched the static part of the dynamic template literal (`link`). |
| 5. True Ambiguity | `<img class="ambiguous-image">` | AMBIGUOUS | AMBIGUOUS | **AMBIGUOUS** | 3 (Tie) | Safely recognized that `ProfileImage.tsx` and `BannerImage.tsx` are indistinguishable. |

## Regex Comparison
The legacy Node.js Regex approach would have:
- Failed Case 4 completely (Regex cannot safely parse `` className={`link ${...}`} ``).
- Failed Case 5 dangerously (Regex would have just returned the first file it grep'd, causing a patch to the wrong component).
- Returned incorrect source line numbers because regex cannot determine the true bounds of a multi-line JSX element.

## Result
**FEASIBLE**

## Evidence
The TypeScript AST approach successfully extracted robust source metadata and deterministically mapped real Playwright DOM snippets to the correct TSX source components with 100% precision in our controlled cases, while safely trapping ambiguous structures that could cause dangerous patches. 

## Limitations
- **Cross-Component Abstraction**: If a component spreads props (`<img {...props} />`) without explicit classes, the matcher currently lacks the data flow analysis to score it highly.
- **Ambiguity Resolution**: The system currently gives up on `AMBIGUOUS`. In production, traversing up the DOM to match parent containers against the parent JSX tree could break the tie.

## Production Implications
To productionize this:
1. We must migrate away from naive regex grepping immediately.
2. The TypeScript AST matcher should be formalized into a robust Node.js microservice (`packages/source-intelligence`) that the Python Orchestrator can call.
3. The AST matcher needs a slightly deeper heuristic for matching nested structures (Parent-Child relationships).

## Next Micro-Step
Formally delete the legacy regex source-matcher in Stream B and initialize `packages/source-intelligence` as a dedicated Node.js microservice focused exclusively on AST parsing and matching, communicating with the master Python engine.
