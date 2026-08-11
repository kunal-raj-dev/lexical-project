# AccessiFix Engine — Implementation Plan

> Pure plan. No code. Hand each module to an agent to build.

---

## What You're Building

A specialized AI accessibility engine that takes scan findings as input and produces verified, optimized fixes as output. It works independently from your friend's scanner/frontend.

```
Findings (input) → Dedup → Cluster → Specialists → Fix Gen → Simulate (output)
     M0              M1       M2         M3           M4+M5      M6
```

**Your friend builds:** Scanner (Playwright + axe-core + Lighthouse), Frontend, Normalization
**You build:** Everything after normalized findings arrive

---

## Architecture

```
┌──────────────────────────────────────────────────────────┐
│                  ACCESSIFIX ENGINE                        │
│                                                          │
│  Normalized ──▶ Dedup ──▶ Cluster ──▶ Specialists        │
│  Findings        Layer     Engine      (3 domain experts) │
│                                           │               │
│                                           ▼               │
│                                      Orchestrator         │
│                                      (routes work,        │
│                                       manages tokens)     │
│                                           │               │
│                                    ┌──────┴──────┐        │
│                                    ▼             ▼        │
│                              Template Fix    AI Fix       │
│                              (0 tokens)    (LLM call)     │
│                                    │             │        │
│                                    └──────┬──────┘        │
│                                           ▼               │
│                                    Sandbox Simulator      │
│                                    (prove fix works)      │
│                                           │               │
│                                           ▼               │
│                                     API Endpoints         │
└──────────────────────────────────────────────────────────┘
```

---

## Dependency Graph

```
M0: Models + Mock Data        ← START HERE, no dependencies
  │
  ├──▶ M1: Deduplication      ← depends on M0
  │      │
  │      └──▶ M2: Clustering  ← depends on M0, M1
  │
  ├──▶ M3: Knowledge Base     ← depends on M0 only (parallel with M1/M2)
  │
  └──▶ M4: Specialists        ← depends on M0, M3
         │
         └──▶ M5: AI Pipeline + Orchestrator  ← depends on M0–M4
                │
                └──▶ M6: Simulator            ← depends on M5 + Playwright
                       │
                       └──▶ M7: API Layer     ← depends on everything
```

> [!TIP]
> **M0, M1, M2 are sequential.** But **M3 (Knowledge Base) can be built in parallel** with M1/M2 since it only depends on M0.

---

## Project Structure

```
accessifix-engine/
├── pyproject.toml
├── requirements.txt
├── engine/
│   ├── __init__.py
│   ├── config.py
│   ├── models/
│   │   ├── finding.py
│   │   ├── cluster.py
│   │   ├── fix.py
│   │   └── simulation.py
│   ├── dedup/
│   │   ├── deduplicator.py
│   │   └── rule_mapping.py
│   ├── clustering/
│   │   ├── clusterer.py
│   │   ├── fingerprint.py
│   │   └── enrichment.py
│   ├── knowledge/
│   │   ├── registry.py
│   │   └── rules/
│   │       ├── accessibility.yaml
│   │       ├── seo.yaml
│   │       └── performance.yaml
│   ├── specialists/
│   │   ├── base.py
│   │   ├── accessibility.py
│   │   ├── seo.py
│   │   └── performance.py
│   ├── orchestrator/
│   │   ├── orchestrator.py
│   │   ├── tier_selector.py
│   │   └── token_budget.py
│   ├── ai/
│   │   ├── context_builder.py
│   │   ├── prompt_templates.py
│   │   ├── llm_gateway.py
│   │   ├── output_validator.py
│   │   └── fallback.py
│   ├── simulator/
│   │   ├── sandbox.py
│   │   ├── patcher.py
│   │   └── comparator.py
│   └── api/
│       ├── app.py
│       ├── clusters.py
│       ├── fixes.py
│       └── simulations.py
├── tests/
│   ├── mock_data/
│   │   └── findings.json
│   └── checkpoints/
│       ├── check_m0_models.py
│       ├── check_m1_dedup.py
│       ├── check_m2_cluster.py
│       ├── check_m3_knowledge.py
│       ├── check_m4_specialists.py
│       ├── check_m5_orchestrator.py
│       ├── check_m6_simulator.py
│       ├── check_m7_api.py
│       └── check_all.py
└── scripts/
    └── generate_mock_data.py
```

**Dependencies:** `pydantic`, `pyyaml`, `fastapi`, `uvicorn`, `httpx`, `pytest`, `rich`, `playwright` (for M6 only)

---

## Module 0: Data Models + Mock Data

### Purpose
Define all data contracts (Pydantic models) that every module depends on. Generate realistic mock findings for development.

### Files to Create
- `engine/models/finding.py`
- `engine/models/cluster.py`
- `engine/models/fix.py`
- `engine/models/simulation.py`
- `engine/models/__init__.py`
- `scripts/generate_mock_data.py`

### Finding Model (input contract — matches your friend's output)

| Field | Type | Required | Description |
|-------|------|----------|-------------|
| id | string | auto-generated | Unique finding ID |
| source | enum: `axe`, `lighthouse`, `custom` | yes | Which scanner found it |
| category | enum: `accessibility`, `seo`, `performance` | yes | Issue domain |
| rule_id | string | yes | e.g., `button-name`, `image-alt` |
| title | string | yes | Human-readable issue title |
| description | string | yes | Detailed description |
| severity | enum: `critical`, `serious`, `moderate`, `minor` | yes | Impact level |
| selectors | list of strings | yes | CSS selectors targeting affected elements |
| html_snippets | list of strings | yes | Actual HTML of violating elements |
| help_url | string | optional | Link to rule documentation |
| manual_review_required | boolean | default: false | Needs human judgment |
| dom_path | string | optional | e.g., `body > nav > button` |
| parent_context | string | optional | Surrounding HTML for context |
| attributes | dict | optional | Element attributes |
| page_url | string | optional | URL of the scanned page |
| screenshot_ref | string | optional | Screenshot file reference |

### Cluster Model (your output from clustering)

| Field | Type | Description |
|-------|------|-------------|
| cluster_id | string | e.g., `clst_001` |
| title | string | Human-readable cluster title |
| rule_id | string | Shared rule ID across grouped findings |
| wcag_criteria | string | e.g., `4.1.2` |
| category | string | `accessibility` / `seo` / `performance` |
| severity | string | Highest severity in the group |
| instance_count | int | How many findings in this cluster |
| finding_ids | list of strings | Which finding IDs are grouped here |
| representative_snippet | string | Best example HTML from the cluster |
| affected_selectors | list of strings | All unique selectors |
| likely_root_cause | string | Template-based explanation |
| impact | string | Who is affected and how |
| fix_status | string | `pending` / `generated` / `simulated` / `verified` |
| fix_tier | string | `template` / `light_ai` / `full_ai` |
| estimated_score_impact | float | How much score improves if fixed |

### Fix Model (output from fix generation)

| Field | Type | Description |
|-------|------|-------------|
| fix_id | string | Unique fix ID |
| cluster_id | string | Which cluster this fixes |
| title | string | Short fix title |
| explanation | string | Why this is an issue (2-4 sentences) |
| root_cause | string | Technical root cause |
| suggested_before | string | Current HTML |
| suggested_after | string | Fixed HTML |
| confidence | float | 0.0 to 1.0 |
| tier | string | `template` / `light_ai` / `full_ai` |
| tokens_used | int | 0 for templates |
| requires_manual_review | boolean | Should developer verify? |
| validation_steps | list of strings | How to verify the fix |
| wcag_link | string | Relevant WCAG understanding doc |
| prompt_version | string | Which prompt generated this |
| generated_at | datetime | When fix was created |
| specialist | string | Which domain expert produced it |

### SimulationResult Model

| Field | Type | Description |
|-------|------|-------------|
| simulation_id | string | Unique simulation ID |
| fix_id | string | Which fix was tested |
| before_violations | int | Violation count before fix |
| after_violations | int | Violation count after fix |
| rule_passed | boolean | Did the specific rule pass after fix? |
| score_before | float | Accessibility score before |
| score_after | float | Accessibility score after |
| score_improvement | float | Delta |
| screenshot_before | string | Screenshot path |
| screenshot_after | string | Screenshot path |
| is_sandbox | boolean | Always true (we don't modify real sites) |

### Mock Data Requirements

Generate a `findings.json` with **32 findings** that cover:
- 12 `button-name` violations (same pattern, should cluster into 1)
- 5 `image-alt` violations (should cluster into 1)
- 3 `color-contrast` violations (should cluster into 1)
- 4 `label` violations (should cluster into 1)
- 1 `html-has-lang` violation
- 2 SEO findings: `document-title`, `meta-description`
- 2 performance findings: `offscreen-images`
- 2 **duplicate findings** (same issue reported by both axe and Lighthouse — to test dedup)
- 1 `link-name` violation

### ✅ Checkpoint M0

Run: `python tests/checkpoints/check_m0_models.py`

**Pass criteria (6 checks):**
1. ✅ All 4 models import without error
2. ✅ Can create a Finding from a dict with auto-generated ID
3. ✅ Can create a Cluster with default `fix_status = "pending"`
4. ✅ Can create a Fix with `tokens_used = 0`
5. ✅ `findings.json` exists and has 32+ entries
6. ✅ Every entry in findings.json parses into a valid Finding object

---

## Module 1: Deduplication Engine

### Purpose
Remove duplicate findings when both axe-core and Lighthouse report the same issue. Keep the axe-core version (richer data).

### Files to Create
- `engine/dedup/rule_mapping.py`
- `engine/dedup/deduplicator.py`

### Logic

**Rule Mapping:** A dictionary that maps Lighthouse audit IDs to their equivalent axe-core rule IDs. About 25 rules overlap. SEO-only and performance-only rules have no axe equivalent.

**Deduplication Strategy:**
1. Process axe-core findings first (priority source — better selectors and HTML)
2. For each Lighthouse finding, compute a dedup key: `canonical_rule_id + first_selector`
3. If an axe finding already has the same key → drop the Lighthouse one
4. Keep all Lighthouse-only findings (SEO, performance) untouched
5. Return: deduplicated findings list + list of removed duplicates

**DeduplicationResult** should contain:
- `findings` — deduplicated list
- `removed` — list of dropped duplicates
- `original_count` — input size
- `deduped_count` — output size

### ✅ Checkpoint M1

Run: `python tests/checkpoints/check_m1_dedup.py`

**Pass criteria (5 checks):**
1. ✅ Input count matches mock data (32)
2. ✅ Removed ≥2 duplicates
3. ✅ Output count < input count
4. ✅ All removed findings are from Lighthouse (axe kept)
5. ✅ SEO and performance findings survived (they're Lighthouse-only, not duplicates)

---

## Module 2: Clustering Engine

### Purpose
Group deduplicated findings into root-cause clusters. 12 icon-button issues → 1 cluster. Zero AI tokens.

### Files to Create
- `engine/clustering/fingerprint.py`
- `engine/clustering/clusterer.py`
- `engine/clustering/enrichment.py`

### Logic

**Fingerprinting:** Each finding gets a deterministic cluster key computed from:
- `rule_id` (e.g., `button-name`)
- Normalized CSS class pattern (strip trailing numbers: `.icon-btn-3` → `icon-btn`)
- HTML structure skeleton (strip attributes and text, hash the tag structure)

Findings with the same fingerprint → same cluster.

**Cluster Building:** For each group:
- Title: from a template map of rule_id → human title
- Severity: highest in the group
- Representative snippet: shortest HTML snippet (most readable)
- Instance count: number of findings
- Affected selectors: unique selectors from all findings (cap at 10)
- Likely root cause: if >3 instances with shared CSS classes → "Repeated pattern with shared class: X". Otherwise → the finding's own description
- Impact: from a template map of rule_id → impact statement

**Sorting:** Critical severity first, then by instance count descending.

### ✅ Checkpoint M2

Run: `python tests/checkpoints/check_m2_cluster.py`

**Pass criteria (7 checks):**
1. ✅ Clusters were created (count > 0)
2. ✅ Fewer clusters than findings (grouping actually worked)
3. ✅ 12 icon buttons → exactly 1 cluster with instance_count = 12
4. ✅ 5 missing alt texts → exactly 1 cluster with instance_count = 5
5. ✅ First cluster has severity = critical (sorted correctly)
6. ✅ All clusters have required fields (cluster_id, title, rule_id, severity, instance_count, likely_root_cause, impact, representative_snippet)
7. ✅ Multiple categories present in clusters (accessibility, seo, performance)

**Bonus: Print a cluster summary table** showing ID, rule, severity, instance count, category.

---

## Module 3: Knowledge Base + Template Library

### Purpose
A YAML-based library of known rules with pre-written fix templates. This is where ~40% of fixes come from with zero AI cost.

### Files to Create
- `engine/knowledge/rules/accessibility.yaml` — 8+ accessibility rules
- `engine/knowledge/rules/seo.yaml` — 3+ SEO rules
- `engine/knowledge/rules/performance.yaml` — 3+ performance rules
- `engine/knowledge/registry.py` — Loads YAML, provides lookup

### YAML Schema per Rule

Each rule entry should have:
- `rule_id` — canonical ID
- `title` — human-readable name
- `wcag_criteria` — WCAG success criterion (for a11y rules)
- `wcag_url` — link to WCAG understanding doc
- `principle` — perceivable / operable / understandable / robust
- `level` — A / AA / AAA
- `severity_default` — default severity
- `has_template_fix` — boolean: can we fix this without AI?
- `context_dependent` — boolean: does the fix depend on page content?
- `affected_users` — list of user groups affected
- `assistive_tech_impact` — what happens in screen readers, etc.
- `fix_template` (if has_template_fix = true):
  - `title`, `explanation`, `root_cause`, `confidence`, `manual_review`
  - `validation_steps` — how to verify the fix
  - `pattern` — type of fix (add_attribute, add_element, change_value)

### Tier Classification Logic

The registry should expose a `get_tier(rule_id)` method:
- Rule has template AND is NOT context-dependent → **`template`** (zero tokens)
- Rule has template AND IS context-dependent → **`light_ai`** (small prompt)
- Rule has NO template → **`full_ai`** (full reasoning)
- Unknown rule → **`full_ai`**

### Rules to Include

**Accessibility (8+ rules):**
`html-has-lang`, `document-title`, `button-name`, `image-alt`, `label`, `link-name`, `color-contrast`, `aria-hidden-focus`

**SEO (3+ rules):**
`document-title`, `meta-description`, `heading-order`

**Performance (3+ rules):**
`offscreen-images`, `render-blocking-resources`, `uses-responsive-images`

### ✅ Checkpoint M3

Run: `python tests/checkpoints/check_m3_knowledge.py`

**Pass criteria (7 checks):**
1. ✅ Loaded ≥10 rules total
2. ✅ ≥5 rules have template fixes
3. ✅ ≥2 rules are fully deterministic (template + not context-dependent)
4. ✅ Can look up `button-name` rule and it has wcag_criteria = `4.1.2`
5. ✅ Tier selection: `html-has-lang` → template, `button-name` → light_ai, `color-contrast` → full_ai
6. ✅ Unknown rules default to `full_ai`
7. ✅ All template fixes have required fields (title, explanation, root_cause, confidence, validation_steps)

**Bonus: Print tier distribution** (how many template / light_ai / full_ai)

---

## Module 4: Domain Specialists

### Purpose
Three expert modules that understand accessibility, SEO, and performance at a deep level. Each specialist can add domain context, generate template fixes, validate AI fixes, and prioritize clusters.

### Files to Create
- `engine/specialists/base.py` — Abstract base class
- `engine/specialists/accessibility.py`
- `engine/specialists/seo.py`
- `engine/specialists/performance.py`

### Interface (all 3 must implement)

| Method | Returns | Purpose |
|--------|---------|---------|
| `domain()` | string | Returns `accessibility`, `seo`, or `performance` |
| `enhance_context(cluster)` | dict | Adds domain-specific keys for AI prompts |
| `generate_template_fix(cluster)` | Fix or None | Tries Tier 1 fix. Returns None if rule needs AI |
| `validate_fix(fix, cluster)` | boolean | Checks if an AI-generated fix is valid |
| `get_priority_score(cluster)` | float 0.0–1.0 | How urgently this cluster should be fixed |

### Accessibility Specialist Details
- `enhance_context` adds: wcag_criteria, wcag_principle, wcag_level, affected_users (list), assistive_tech_impact (string), common_fix_pattern, constraints
- `generate_template_fix`: uses knowledge registry to build a Fix with tier="template" and tokens_used=0. Only works if rule has_template_fix=true AND is not context_dependent (or has a simple pattern)
- `validate_fix`: checks that the AI fix doesn't remove existing ARIA attributes, doesn't change element semantics, and actually adds accessibility improvements
- `get_priority_score`: severity × WCAG principle weight × volume bonus. Operable issues score higher than robust issues. More instances = higher priority

### SEO Specialist Details
- `enhance_context` adds: seo_category, search_engine_impact, quick_win flag
- `generate_template_fix`: SEO fixes are often very deterministic (add title, add meta description)
- `validate_fix`: checks fix doesn't remove existing SEO tags
- `get_priority_score`: critical SEO issues (title, meta) score higher

### Performance Specialist Details
- `enhance_context` adds: core_web_vital affected (LCP/FCP/CLS), estimated_time_savings_ms, optimization_category
- `generate_template_fix`: e.g., adding `loading="lazy"` to images
- `validate_fix`: checks fix doesn't break image loading or script execution
- `get_priority_score`: LCP-affecting issues score higher

### ✅ Checkpoint M4

Run: `python tests/checkpoints/check_m4_specialists.py`

**Pass criteria (8 checks):**
1. ✅ Each specialist returns correct domain string
2. ✅ Accessibility specialist adds WCAG context keys to a cluster
3. ✅ Template fix generated for `html-has-lang` (deterministic rule)
4. ✅ That template fix has `tokens_used = 0`
5. ✅ SEO specialist adds search-related context keys
6. ✅ Performance specialist adds Core Web Vital context keys
7. ✅ All priority scores are between 0.0 and 1.0
8. ✅ Generated ≥2 template fixes total across all specialists (free fixes)

**Bonus: Print list of all rules that got free template fixes**

---

## Module 5: AI Pipeline + Orchestrator

### Purpose
The orchestrator runs the full pipeline: findings → dedup → cluster → route to specialists → generate fixes (template or AI) → validate. The AI pipeline handles context building, prompt formatting, LLM calls, and response validation.

### Files to Create
- `engine/ai/context_builder.py`
- `engine/ai/prompt_templates.py`
- `engine/ai/llm_gateway.py`
- `engine/ai/output_validator.py`
- `engine/ai/fallback.py`
- `engine/orchestrator/orchestrator.py`
- `engine/orchestrator/token_budget.py`
- `engine/config.py`

### Orchestrator Pipeline

1. Receive list of Findings
2. Deduplicate (call M1)
3. Cluster (call M2)
4. Enrich each cluster with WCAG/SEO/perf metadata
5. Sort clusters by priority
6. For each cluster:
   a. Select the right specialist based on `cluster.category`
   b. Try template fix first (Tier 1, 0 tokens)
   c. If no template → check token budget → call AI (Tier 2 or 3)
   d. Validate the fix (specialist.validate_fix)
   e. If validation fails → retry once with stricter prompt → if still fails → use fallback
7. Return: clusters, fixes, token usage summary

### Token Budget Manager
- Max tokens per scan (configurable, default 50,000)
- Track: total used, remaining, calls by tier
- Estimated costs: template = 0, light_ai = ~800, full_ai = ~3,000
- `can_afford(tier)` → boolean
- `record_usage(tokens, tier)` → updates budget
- `get_usage()` → summary dict

### AI Context Builder
- Takes a Cluster + domain context from specialist
- Outputs a flat dict with: rule_id, wcag_criteria, severity, html_snippet (truncated to 500 chars), instance_count, affected_selectors, likely_root_cause, impact, plus any specialist-added keys
- Goal: give the LLM exactly what it needs, nothing more

### Prompt Templates
- Stored as named strings with `{placeholder}` format variables
- Separate templates for: `light_ai` (short prompt, structured response), `full_ai` (detailed prompt with reasoning), plus domain-specific variants for SEO and performance
- Version-controlled names: `light_ai_v1`, `full_ai_v1`, `seo_ai_v1`, `perf_ai_v1`

### Output Validator
- Validates AI JSON response has all required fields
- Checks confidence is between 0.0 and 1.0
- Checks suggestedAfter differs from suggestedBefore
- Checks no invented file paths or line numbers
- Returns pass/fail

### LLM Gateway
- Provider-agnostic interface: takes prompt + context + tier → returns response + token count
- Tier controls parameters: light_ai uses temperature=0, max_tokens=500; full_ai uses temperature=0.2, max_tokens=1500
- Start with one provider (OpenAI or Anthropic). The abstraction allows switching later

### Dry-Run Mode
- When no API key is set, orchestrator should still work
- Template fixes generate normally (0 tokens)
- AI fixes return a placeholder fix with `tier="dry_run"` and `confidence=0`
- This lets you test the full pipeline without paying for tokens

### Fallback Strategy
When AI fails (invalid JSON, validation fails, timeout):
1. Retry once with a stricter prompt
2. If still fails → generate a generic fix from the knowledge base template (even if context-dependent, use the template with `confidence=0.5` and `requires_manual_review=true`)
3. Never show "AI generation failed" to the user

### ✅ Checkpoint M5

Run: `python tests/checkpoints/check_m5_orchestrator.py`

**Works in two modes:**
- **Without API key:** Tests template fixes + dry-run AI (validates prompts compile, pipeline runs end-to-end)
- **With API key (`LLM_API_KEY` env var):** Also tests real AI generation for 1 cluster

**Pass criteria (9 checks):**
1. ✅ Orchestrator initializes (reports mode: LIVE or DRY RUN)
2. ✅ Full pipeline runs: N findings → M clusters with fixes
3. ✅ ≥2 template fixes generated with tokens_used = 0
4. ✅ Token budget is tracked (has total_tokens and remaining)
5. ✅ Context builder produces dict with required keys (rule_id, severity, html_snippet, instance_count)
6. ✅ All prompt templates format without KeyError (tested with dummy values)
7. ✅ Output validator accepts good response and rejects bad response (confidence > 1.0)
8. ✅ All fixes have required fields (fix_id, cluster_id, title, explanation, suggested_before, suggested_after, confidence, tier, specialist)
9. ✅ (With API key only) At least 1 real AI fix generated with tokens_used > 0

**Bonus: Print fix generation summary table** (cluster, rule, tier, tokens, confidence)

---

## Module 6: Sandbox Simulator

### Purpose
Prove that a fix actually works by: opening the page in Playwright → injecting the fix → re-running the specific axe-core rule → comparing before/after.

### Files to Create
- `engine/simulator/sandbox.py`
- `engine/simulator/patcher.py`
- `engine/simulator/comparator.py`

### Dependencies
- `playwright` must be installed: `pip install playwright && python -m playwright install chromium`

### Simulation Flow
1. Open the URL in a headless Chromium browser
2. Inject axe-core via `<script>` tag
3. Run axe-core for the specific rule → save "before" violation count
4. Apply the fix by manipulating the DOM via JavaScript (e.g., `element.setAttribute('aria-label', 'Menu')`)
5. Re-run axe-core for the same rule → save "after" violation count
6. Take before/after screenshots
7. Return SimulationResult with score improvement

### Patcher
- Takes a Fix object (suggestedBefore, suggestedAfter, selectors)
- Generates JavaScript that applies the fix to matching elements
- Must handle: adding attributes, changing attributes, adding child elements, wrapping elements

### Comparator
- Compares before/after axe-core results
- Calculates: violations fixed, violations remaining, rule pass/fail, estimated score change

### ✅ Checkpoint M6

Run: `python tests/checkpoints/check_m6_simulator.py`

**Pass criteria (4 checks):**
1. ✅ Playwright is installed and can launch a browser
2. ✅ Can open a test page, inject axe-core, and get violation count
3. ✅ Can apply a DOM fix (add aria-label) and re-run axe-core
4. ✅ Violation count decreases after fix is applied

---

## Module 7: FastAPI Endpoints

### Purpose
HTTP API that your friend's frontend calls to get clusters, generate fixes, and run simulations.

### Files to Create
- `engine/api/app.py` — FastAPI app setup
- `engine/api/clusters.py` — Cluster endpoints
- `engine/api/fixes.py` — Fix generation endpoints
- `engine/api/simulations.py` — Simulation endpoints

### Endpoints

| Method | Path | Owner | Description |
|--------|------|-------|-------------|
| GET | `/health` | you | Health check |
| GET | `/api/scans/{scanId}/clusters` | you | Run dedup + clustering on scan findings, return clusters |
| POST | `/api/clusters/{clusterId}/generate-fix` | you | Generate a fix for one cluster |
| POST | `/api/fixes/{fixId}/simulate` | you | Apply fix in sandbox, return proof |
| GET | `/api/scans/{scanId}/comparison` | you | Before/after comparison for all fixes |

### Your Friend's Endpoints (that you consume)

| Method | Path | Owner | Description |
|--------|------|-------|-------------|
| POST | `/api/scans` | friend | Create a scan |
| GET | `/api/scans/{scanId}` | friend | Get scan status |
| GET | `/api/scans/{scanId}/findings` | friend | Get normalized findings |

### ✅ Checkpoint M7

Run: `python tests/checkpoints/check_m7_api.py`

**Pass criteria (3 checks):**
1. ✅ Health endpoint returns 200
2. ✅ Cluster endpoint returns JSON with `clusters` array
3. ✅ Fix generation endpoint returns JSON with `fix_id`

---

## Master Checkpoint Runner

`tests/checkpoints/check_all.py` — runs every checkpoint in sequence, stops at first failure, shows a progress bar.

```
████████████████████████████████████████████████████████████
  ACCESSIFIX ENGINE — FULL SYSTEM CHECK
████████████████████████████████████████████████████████████
  ✅ M0: Data Models
  ✅ M1: Deduplication
  ✅ M2: Clustering
  ❌ M3: Knowledge Base        ← You're here, fix this next

  PROGRESS: 3/8 modules complete
  ██████████████████░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░
████████████████████████████████████████████████████████████
```

---

## Build Schedule

| Day | What to Build | Checkpoint to Pass | Needs Friend? |
|-----|---------------|-------------------|---------------|
| **1** | M0: Models + mock data | `check_m0` → 6 ✅ | ❌ No |
| **1** | M1: Deduplication | `check_m1` → 5 ✅ | ❌ No |
| **2** | M2: Clustering | `check_m2` → 7 ✅ + cluster table | ❌ No |
| **2** | M3: Knowledge base YAML | `check_m3` → 7 ✅ + tier chart | ❌ No |
| **3** | M4: 3 Domain specialists | `check_m4` → 8 ✅ + free fix list | ❌ No |
| **4** | M5: AI pipeline + Orchestrator | `check_m5` → 9 ✅ + fix table | ❌ No (dry-run) |
| **5** | M6: Sandbox simulator | `check_m6` → 4 ✅ | ⚠️ Playwright |
| **6** | M7: API endpoints | `check_m7` → 3 ✅ | ⚠️ Need agreed contract |
| **7** | Integration | `check_all` → 8/8 ████████ | ✅ Yes |

> [!IMPORTANT]
> **Days 1–4 are 100% independent from your friend.** Build and test with mock data. That's 5 modules (M0–M4) done before any integration.

---

## Token Budget Model

| Site Size | Findings | Clusters | Template Fixes (free) | AI Fixes | Est. Total Tokens | Est. Cost |
|-----------|----------|----------|-----------------------|----------|-------------------|-----------|
| Small | 15 | 5 | 2 | 3 | ~4,000 | ~$0.02 |
| Medium | 40 | 10 | 4 | 6 | ~8,000 | ~$0.04 |
| Large | 100 | 20 | 8 | 12 | ~16,000 | ~$0.08 |

**Key insight:** Clustering alone saves 80%+ of tokens (8 AI calls instead of 50). Template fixes save another 30-40% of those remaining calls.

---

## Integration Contract with Your Friend

### Before you build separately — agree on:

1. **The Finding schema** — exact fields, types, which are required
2. **How findings are stored** — database? JSON file? In-memory API response?
3. **How you fetch findings** — `GET /api/scans/{scanId}/findings` response shape
4. **Scan status flow** — `queued` → `scanning` → `completed` → `clustered`
5. **Where your engine runs** — same server? Separate service? Called by friend's backend?

### The handoff point:
Your friend's scanner produces a list of normalized Findings → your engine consumes them and produces Clusters + Fixes + Simulations.

---

## How to Use This Plan with Agents

Give each module to an agent with:

1. **The module description** from this plan (purpose, files, logic)
2. **The model schemas** it depends on (from M0)
3. **The checkpoint** it must pass
4. **This instruction:** "Build this module. When done, run the checkpoint script. All checks must pass ✅ before you're done."

The agent builds, the checkpoint verifies, you move on.
