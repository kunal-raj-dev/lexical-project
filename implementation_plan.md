# AccessiFix Accessibility Engine — Standalone Build Plan

> Your specialized AI agent that is an expert in accessibility, SEO, and performance — built to work from scan reports to produce optimized, verified fixes.

---

## 🧠 What You're Actually Building

You're not building "some API endpoints." You're building an **intelligent engine** — a specialized agent system that:

1. **Receives** normalized findings from your friend's scanner (axe-core + Lighthouse)
2. **Understands** them deeply across 3 domains (Accessibility, SEO, Performance)
3. **Groups** them into root-cause clusters (deterministic, zero AI)
4. **Fixes** them using a tiered approach (templates → light AI → full AI reasoning)
5. **Proves** the fixes work via sandbox simulation
6. **Optimizes** token usage so it's 10x cheaper than naive LLM approaches

```
┌──────────────────────────────────────────────────────────────────────────┐
│                     ACCESSIFIX ENGINE (Your Work)                        │
│                                                                          │
│  ┌─────────────┐    ┌──────────────┐    ┌───────────────┐               │
│  │  Normalized  │───▶│  Dedup &     │───▶│   Clustering  │               │
│  │  Findings    │    │  Merge Layer │    │   Engine      │               │
│  │  (from scan) │    └──────────────┘    └───────┬───────┘               │
│  └─────────────┘                                 │                       │
│                                                  ▼                       │
│                    ┌─────────────────────────────────────────┐           │
│                    │         DOMAIN SPECIALISTS              │           │
│                    │                                         │           │
│                    │  ┌─────────────┐  ┌──────┐  ┌───────┐  │           │
│                    │  │Accessibility│  │ SEO  │  │ Perf  │  │           │
│                    │  │  Specialist │  │Expert│  │Expert │  │           │
│                    │  └──────┬──────┘  └──┬───┘  └──┬────┘  │           │
│                    │         │            │         │        │           │
│                    └─────────┼────────────┼─────────┼────────┘           │
│                              ▼            ▼         ▼                    │
│                    ┌─────────────────────────────────────────┐           │
│                    │           ORCHESTRATOR                   │           │
│                    │  Routes clusters → right specialist      │           │
│                    │  Manages token budget                    │           │
│                    │  Selects fix tier (template/AI)          │           │
│                    └────────────────┬────────────────────────┘           │
│                                    ▼                                     │
│                    ┌─────────────────────────────────────────┐           │
│                    │         FIX GENERATOR                    │           │
│                    │  Tier 1: Template Library (0 tokens)     │           │
│                    │  Tier 2: Light AI (minimal tokens)       │           │
│                    │  Tier 3: Full AI Reasoning (full tokens) │           │
│                    └────────────────┬────────────────────────┘           │
│                                    ▼                                     │
│                    ┌─────────────────────────────────────────┐           │
│                    │       SANDBOX SIMULATOR                  │           │
│                    │  Apply fix → Re-run audit → Prove it     │           │
│                    └─────────────────────────────────────────┘           │
│                                                                          │
└──────────────────────────────────────────────────────────────────────────┘
```

---

## 📁 Project Structure

Build this as a standalone Python package. It plugs into your friend's backend via clear interfaces.

```
accessifix-engine/
├── README.md
├── pyproject.toml
├── requirements.txt
│
├── engine/
│   ├── __init__.py
│   ├── config.py                    # All config, env vars, token budgets
│   │
│   ├── models/                      # Data models (Pydantic)
│   │   ├── __init__.py
│   │   ├── finding.py               # Normalized finding schema
│   │   ├── cluster.py               # Cluster model
│   │   ├── fix.py                   # Fix recommendation model
│   │   ├── simulation.py            # Simulation result model
│   │   └── context.py               # AI context packet model
│   │
│   ├── dedup/                       # Deduplication layer
│   │   ├── __init__.py
│   │   ├── deduplicator.py          # Cross-tool deduplication
│   │   └── rule_mapping.py          # axe-core ↔ Lighthouse rule ID map
│   │
│   ├── clustering/                  # Root-cause clustering
│   │   ├── __init__.py
│   │   ├── clusterer.py             # Main clustering engine
│   │   ├── strategies.py            # Clustering strategies
│   │   ├── fingerprint.py           # Cluster key computation
│   │   └── enrichment.py            # Cluster metadata enrichment
│   │
│   ├── specialists/                 # Domain expert modules
│   │   ├── __init__.py
│   │   ├── base.py                  # Base specialist interface
│   │   ├── accessibility.py         # WCAG / a11y specialist
│   │   ├── seo.py                   # SEO specialist
│   │   └── performance.py           # Performance specialist
│   │
│   ├── orchestrator/                # Routes work to right specialist
│   │   ├── __init__.py
│   │   ├── orchestrator.py          # Main orchestration logic
│   │   ├── tier_selector.py         # Decides template vs AI
│   │   └── token_budget.py          # Token budget manager
│   │
│   ├── knowledge/                   # Known-rules template library
│   │   ├── __init__.py
│   │   ├── registry.py              # Rule registry loader
│   │   ├── rules/
│   │   │   ├── accessibility.yaml   # ~50 a11y rules with templates
│   │   │   ├── seo.yaml             # ~20 SEO rules with templates
│   │   │   └── performance.yaml     # ~15 perf rules with templates
│   │   └── wcag_mapping.py          # WCAG criteria → rule mapping
│   │
│   ├── ai/                          # AI fix generation
│   │   ├── __init__.py
│   │   ├── context_builder.py       # Builds structured context
│   │   ├── prompt_templates.py      # Version-controlled prompts
│   │   ├── llm_gateway.py           # Provider-agnostic LLM calls
│   │   ├── output_validator.py      # Validates AI responses
│   │   └── fallback.py              # Fallback when AI fails
│   │
│   ├── simulator/                   # DOM patch simulation
│   │   ├── __init__.py
│   │   ├── sandbox.py               # Playwright sandbox manager
│   │   ├── patcher.py               # DOM manipulation engine
│   │   └── comparator.py            # Before/after comparison
│   │
│   └── api/                         # FastAPI routes (your endpoints)
│       ├── __init__.py
│       ├── clusters.py              # GET /clusters
│       ├── fixes.py                 # POST /generate-fix
│       └── simulations.py           # POST /simulate
│
├── tests/
│   ├── __init__.py
│   ├── mock_data/
│   │   ├── findings_small.json      # 15 findings
│   │   ├── findings_medium.json     # 40 findings
│   │   └── findings_large.json      # 100 findings
│   ├── test_dedup.py
│   ├── test_clustering.py
│   ├── test_specialists.py
│   ├── test_orchestrator.py
│   ├── test_ai_pipeline.py
│   └── test_simulator.py
│
└── scripts/
    ├── generate_mock_data.py        # Creates realistic test findings
    └── evaluate_prompts.py          # Prompt quality evaluation
```

---

## Module 1: Data Models (`engine/models/`)

These are the contracts between every module. Build them **first** — everything else depends on them.

### Finding Model (input from your friend's scanner)

```python
# engine/models/finding.py
from pydantic import BaseModel
from typing import Optional
from enum import Enum

class Source(str, Enum):
    AXE = "axe"
    LIGHTHOUSE = "lighthouse"
    CUSTOM = "custom"

class Category(str, Enum):
    ACCESSIBILITY = "accessibility"
    SEO = "seo"
    PERFORMANCE = "performance"

class Severity(str, Enum):
    CRITICAL = "critical"
    SERIOUS = "serious"
    MODERATE = "moderate"
    MINOR = "minor"

class Finding(BaseModel):
    id: str
    source: Source
    category: Category
    rule_id: str                    # e.g., "button-name", "image-alt"
    title: str
    description: str
    severity: Severity
    selectors: list[str]            # CSS selectors that match
    html_snippets: list[str]        # Actual HTML of violations
    help_url: Optional[str] = None
    manual_review_required: bool = False
    
    # Extended fields your engine adds
    dom_path: Optional[str] = None          # "body > nav > button"
    parent_context: Optional[str] = None    # Surrounding HTML
    attributes: Optional[dict] = None       # Element attributes
    page_url: Optional[str] = None
    screenshot_ref: Optional[str] = None
```

### Cluster Model (your output)

```python
# engine/models/cluster.py
from pydantic import BaseModel
from typing import Optional

class Cluster(BaseModel):
    cluster_id: str
    title: str
    rule_id: str
    wcag_criteria: Optional[str] = None
    category: str                           # "accessibility" | "seo" | "performance"
    severity: str                           # highest severity in cluster
    instance_count: int
    finding_ids: list[str]                  # which findings belong here
    representative_snippet: str             # best example HTML
    affected_selectors: list[str]
    likely_root_cause: str
    impact: str
    fix_status: str = "pending"             # pending | generated | simulated | verified
    fix_tier: Optional[str] = None          # "template" | "light_ai" | "full_ai"
    estimated_score_impact: Optional[float] = None  # how much score improves
```

### Fix Model (AI output)

```python
# engine/models/fix.py
from pydantic import BaseModel
from typing import Optional
from datetime import datetime

class Fix(BaseModel):
    fix_id: str
    cluster_id: str
    title: str
    explanation: str                        # Why this is an issue
    root_cause: str                         # What causes it
    suggested_before: str                   # Current HTML
    suggested_after: str                    # Fixed HTML
    confidence: float                       # 0.0 - 1.0
    tier: str                               # "template" | "light_ai" | "full_ai"
    tokens_used: int                        # 0 for templates
    requires_manual_review: bool
    validation_steps: list[str]
    wcag_link: Optional[str] = None
    prompt_version: Optional[str] = None
    generated_at: datetime
    specialist: str                         # "accessibility" | "seo" | "performance"
```

### Simulation Model (proof)

```python
# engine/models/simulation.py
from pydantic import BaseModel
from typing import Optional

class SimulationResult(BaseModel):
    simulation_id: str
    fix_id: str
    before_violations: int
    after_violations: int
    rule_passed: bool
    score_before: Optional[float] = None
    score_after: Optional[float] = None
    score_improvement: Optional[float] = None
    screenshot_before: Optional[str] = None
    screenshot_after: Optional[str] = None
    is_sandbox: bool = True                 # Always true — we don't modify real sites
```

---

## Module 2: Deduplication Layer (`engine/dedup/`)

Your friend's scanner runs **both** axe-core and Lighthouse. They will report the same issue differently. Your engine needs to merge them before clustering.

### Rule ID Mapping

```python
# engine/dedup/rule_mapping.py

# Maps Lighthouse audit IDs → axe-core rule IDs
# When both report the same issue, axe-core wins (better selectors/snippets)
LIGHTHOUSE_TO_AXE_MAP = {
    "image-alt": "image-alt",
    "button-name": "button-name",
    "link-name": "link-name",
    "html-has-lang": "html-has-lang",
    "document-title": "document-title",
    "color-contrast": "color-contrast",
    "meta-viewport": "meta-viewport",
    "label": "label",
    "input-image-alt": "input-image-alt",
    "td-headers-attr": "td-headers-attr",
    "valid-lang": "valid-lang",
    "video-caption": "video-caption",
    "audio-caption": "audio-caption",
    # Lighthouse-only audits (no axe equivalent) → keep as-is
    # "meta-description" → SEO only
    # "font-size" → Performance only
}

def normalize_rule_id(source: str, rule_id: str) -> str:
    """Convert any tool's rule ID to our canonical ID."""
    if source == "lighthouse" and rule_id in LIGHTHOUSE_TO_AXE_MAP:
        return LIGHTHOUSE_TO_AXE_MAP[rule_id]
    return rule_id
```

### Deduplication Engine

```python
# engine/dedup/deduplicator.py

class Deduplicator:
    """
    Removes duplicate findings that appear in both axe-core and Lighthouse.
    Priority: axe-core > Lighthouse (better selectors and HTML snippets).
    """
    
    def deduplicate(self, findings: list[Finding]) -> list[Finding]:
        seen = {}  # canonical_rule_id + selector_hash → Finding
        result = []
        
        # Process axe findings first (they have priority)
        axe_findings = [f for f in findings if f.source == Source.AXE]
        lighthouse_findings = [f for f in findings if f.source == Source.LIGHTHOUSE]
        other_findings = [f for f in findings if f.source == Source.CUSTOM]
        
        for finding in axe_findings:
            key = self._dedup_key(finding)
            seen[key] = finding
            result.append(finding)
        
        for finding in lighthouse_findings:
            key = self._dedup_key(finding)
            if key not in seen:
                # Lighthouse found something axe didn't — keep it
                seen[key] = finding
                result.append(finding)
            # else: axe already has this → skip Lighthouse version
        
        result.extend(other_findings)
        return result
    
    def _dedup_key(self, finding: Finding) -> str:
        canonical_rule = normalize_rule_id(finding.source, finding.rule_id)
        selector_sig = "|".join(sorted(finding.selectors[:3]))
        return f"{canonical_rule}::{selector_sig}"
```

---

## Module 3: Clustering Engine (`engine/clustering/`)

Zero AI tokens. Pure deterministic grouping.

### Fingerprinting

```python
# engine/clustering/fingerprint.py
import hashlib
import re

def compute_cluster_key(finding: Finding) -> str:
    """
    Multi-signal fingerprint for grouping related findings.
    Combines: rule_id + class pattern + HTML structure skeleton
    """
    rule = finding.rule_id
    class_pattern = extract_class_pattern(finding.selectors[0]) if finding.selectors else "none"
    structure = html_skeleton(finding.html_snippets[0]) if finding.html_snippets else "none"
    
    raw = f"{rule}|{class_pattern}|{structure}"
    return hashlib.sha256(raw.encode()).hexdigest()[:12]

def extract_class_pattern(selector: str) -> str:
    """
    Normalize selector to a class pattern.
    '.nav-btn.icon' → 'icon-btn-pattern'
    '#submit-form > button' → 'button-in-form'
    """
    classes = re.findall(r'\.([a-zA-Z0-9_-]+)', selector)
    if classes:
        return "-".join(sorted(classes))
    tags = re.findall(r'^(\w+)', selector)
    return tags[0] if tags else "unknown"

def html_skeleton(html: str) -> str:
    """
    Strip text content, keep only tag structure.
    '<button class="x"><svg><path/></svg></button>' → '<button><svg><path/></svg></button>'
    """
    skeleton = re.sub(r'[^<>/\s\w]', '', html)   # Remove attributes
    skeleton = re.sub(r'\s+', ' ', skeleton)       # Normalize whitespace
    return hashlib.md5(skeleton.encode()).hexdigest()[:8]
```

### Main Clusterer

```python
# engine/clustering/clusterer.py
from collections import defaultdict

class ClusterEngine:
    """Groups deduplicated findings into root-cause clusters."""
    
    def cluster(self, findings: list[Finding]) -> list[Cluster]:
        # Step 1: Group by fingerprint
        groups = defaultdict(list)
        for finding in findings:
            key = compute_cluster_key(finding)
            groups[key].append(finding)
        
        # Step 2: Build cluster objects
        clusters = []
        for idx, (key, group) in enumerate(groups.items()):
            cluster = self._build_cluster(f"clst_{idx:03d}", group)
            clusters.append(cluster)
        
        # Step 3: Sort by severity then instance count (most impactful first)
        severity_order = {"critical": 0, "serious": 1, "moderate": 2, "minor": 3}
        clusters.sort(key=lambda c: (severity_order.get(c.severity, 4), -c.instance_count))
        
        return clusters
    
    def _build_cluster(self, cluster_id: str, findings: list[Finding]) -> Cluster:
        # Highest severity in the group
        severity_priority = {"critical": 0, "serious": 1, "moderate": 2, "minor": 3}
        worst = min(findings, key=lambda f: severity_priority.get(f.severity, 4))
        
        # Shortest snippet as representative (most readable)
        representative = min(findings, key=lambda f: len(f.html_snippets[0]))
        
        # All unique selectors
        all_selectors = list(set(
            sel for f in findings for sel in f.selectors
        ))
        
        return Cluster(
            cluster_id=cluster_id,
            title=self._generate_title(findings[0]),
            rule_id=findings[0].rule_id,
            category=findings[0].category,
            severity=worst.severity,
            instance_count=len(findings),
            finding_ids=[f.id for f in findings],
            representative_snippet=representative.html_snippets[0],
            affected_selectors=all_selectors[:10],  # Cap at 10
            likely_root_cause=self._infer_root_cause(findings),
            impact=self._describe_impact(findings[0]),
        )
    
    def _generate_title(self, finding: Finding) -> str:
        """Template-based title, not AI."""
        titles = {
            "button-name": "Buttons lack accessible names",
            "image-alt": "Images missing alt text",
            "color-contrast": "Text fails color contrast requirements",
            "label": "Form inputs missing labels",
            "link-name": "Links have no discernible text",
            "document-title": "Page missing document title",
            "html-has-lang": "HTML element missing lang attribute",
            # ... extend for all common rules
        }
        return titles.get(finding.rule_id, f"Issue: {finding.title}")
    
    def _infer_root_cause(self, findings: list[Finding]) -> str:
        """Deterministic root-cause inference based on patterns."""
        if len(findings) > 3:
            # Multiple instances → likely shared component
            common_classes = self._find_common_classes(findings)
            if common_classes:
                return f"Repeated pattern with shared class: {', '.join(common_classes)}"
            return "Repeated element pattern across the page"
        return findings[0].description
    
    def _find_common_classes(self, findings: list[Finding]) -> list[str]:
        """Find CSS classes that appear across multiple findings."""
        from collections import Counter
        all_classes = []
        for f in findings:
            for sel in f.selectors:
                classes = re.findall(r'\.([a-zA-Z0-9_-]+)', sel)
                all_classes.extend(classes)
        common = Counter(all_classes).most_common(3)
        return [cls for cls, count in common if count > 1]
```

### Cluster Enrichment

```python
# engine/clustering/enrichment.py

class ClusterEnricher:
    """Adds impact scores and WCAG metadata to clusters."""
    
    def __init__(self, knowledge_registry):
        self.knowledge = knowledge_registry
    
    def enrich(self, cluster: Cluster, total_findings: int) -> Cluster:
        # WCAG criteria mapping
        rule_info = self.knowledge.get_rule(cluster.rule_id)
        if rule_info:
            cluster.wcag_criteria = rule_info.get("wcag_criteria")
        
        # Estimate score impact
        # Rough heuristic: each finding contributes to score proportionally
        weight = {"critical": 10, "serious": 5, "moderate": 2, "minor": 1}
        cluster_weight = weight.get(cluster.severity, 1) * cluster.instance_count
        total_weight = cluster_weight  # simplified — real calc needs all clusters
        cluster.estimated_score_impact = round(
            (cluster.instance_count / max(total_findings, 1)) * 100, 1
        )
        
        # Determine fix tier
        cluster.fix_tier = self._select_tier(cluster, rule_info)
        
        return cluster
    
    def _select_tier(self, cluster: Cluster, rule_info: dict | None) -> str:
        """Decide which fix tier this cluster needs."""
        if rule_info and rule_info.get("has_template_fix"):
            if rule_info.get("context_dependent", False):
                return "light_ai"    # Known rule but needs context
            return "template"        # Known rule, deterministic fix
        return "full_ai"             # Unknown or complex rule
```

---

## Module 4: Domain Specialists (`engine/specialists/`)

Each specialist is an expert in its domain. They understand the **meaning** of findings, not just the data.

### Base Interface

```python
# engine/specialists/base.py
from abc import ABC, abstractmethod

class DomainSpecialist(ABC):
    """
    Base class for domain-specific expert agents.
    Each specialist knows how to:
    1. Validate findings in its domain
    2. Provide domain-specific context for AI prompts
    3. Generate template fixes for known rules
    4. Assess fix quality after AI generation
    """
    
    @abstractmethod
    def domain(self) -> str:
        """Returns: 'accessibility' | 'seo' | 'performance'"""
        pass
    
    @abstractmethod
    def enhance_context(self, cluster: Cluster) -> dict:
        """Add domain-specific context for AI prompting."""
        pass
    
    @abstractmethod
    def generate_template_fix(self, cluster: Cluster) -> Fix | None:
        """Try to fix using templates (Tier 1). Returns None if not possible."""
        pass
    
    @abstractmethod
    def validate_fix(self, fix: Fix, cluster: Cluster) -> bool:
        """Domain expert checks if the AI-generated fix is valid."""
        pass
    
    @abstractmethod
    def get_priority_score(self, cluster: Cluster) -> float:
        """Returns 0.0-1.0 priority for this cluster within the domain."""
        pass
```

### Accessibility Specialist

```python
# engine/specialists/accessibility.py

class AccessibilitySpecialist(DomainSpecialist):
    """
    Expert in WCAG 2.1 AA compliance.
    Knows: ARIA patterns, semantic HTML, keyboard navigation,
    color contrast, screen reader behavior, focus management.
    """
    
    def __init__(self, knowledge_registry):
        self.knowledge = knowledge_registry
        # WCAG principle weights for priority scoring
        self.principle_weights = {
            "perceivable": 0.9,      # Can users perceive the content?
            "operable": 0.95,        # Can users operate the interface?
            "understandable": 0.7,   # Can users understand the information?
            "robust": 0.6            # Is it robust enough for assistive tech?
        }
    
    def domain(self) -> str:
        return "accessibility"
    
    def enhance_context(self, cluster: Cluster) -> dict:
        """Add WCAG-specific context that helps AI generate better fixes."""
        rule = self.knowledge.get_rule(cluster.rule_id)
        return {
            "wcag_criteria": rule.get("wcag_criteria", "unknown") if rule else "unknown",
            "wcag_principle": rule.get("principle", "unknown") if rule else "unknown",
            "wcag_level": rule.get("level", "AA") if rule else "AA",
            "affected_users": self._who_is_affected(cluster.rule_id),
            "assistive_tech_impact": self._assistive_tech_impact(cluster.rule_id),
            "common_fix_pattern": rule.get("common_fix") if rule else None,
            "do_not": self._constraints(cluster.rule_id),
        }
    
    def generate_template_fix(self, cluster: Cluster) -> Fix | None:
        """
        Tier 1: Known accessibility rules with deterministic fixes.
        These rules have well-defined solutions that don't need AI.
        """
        rule = self.knowledge.get_rule(cluster.rule_id)
        if not rule or not rule.get("has_template_fix"):
            return None
        
        if rule.get("context_dependent", False):
            return None  # Needs AI even though we know the rule
        
        template = rule["fix_template"]
        return Fix(
            fix_id=f"fix_{cluster.cluster_id}_tmpl",
            cluster_id=cluster.cluster_id,
            title=template["title"],
            explanation=template["explanation"],
            root_cause=template["root_cause"],
            suggested_before=cluster.representative_snippet,
            suggested_after=self._apply_template(
                cluster.representative_snippet, template
            ),
            confidence=template.get("confidence", 0.92),
            tier="template",
            tokens_used=0,
            requires_manual_review=template.get("manual_review", False),
            validation_steps=template["validation_steps"],
            wcag_link=rule.get("wcag_url"),
            prompt_version="template_v1",
            generated_at=datetime.utcnow(),
            specialist="accessibility",
        )
    
    def validate_fix(self, fix: Fix, cluster: Cluster) -> bool:
        """Domain expert validation of AI-generated accessibility fix."""
        checks = [
            # Fix must not remove existing ARIA attributes
            not self._removes_aria(fix.suggested_before, fix.suggested_after),
            # Fix must not change element semantics inappropriately
            not self._changes_semantics(fix.suggested_before, fix.suggested_after),
            # Fix must add something accessibility-relevant
            self._adds_a11y_improvement(fix.suggested_before, fix.suggested_after),
            # Confidence should be reasonable
            0.0 < fix.confidence <= 1.0,
        ]
        return all(checks)
    
    def get_priority_score(self, cluster: Cluster) -> float:
        """
        Priority based on: severity × user impact × WCAG principle weight.
        Critical keyboard-trapping issue > minor contrast issue.
        """
        severity_score = {"critical": 1.0, "serious": 0.75, "moderate": 0.5, "minor": 0.25}
        base = severity_score.get(cluster.severity, 0.5)
        
        rule = self.knowledge.get_rule(cluster.rule_id)
        principle = rule.get("principle", "robust") if rule else "robust"
        principle_weight = self.principle_weights.get(principle, 0.5)
        
        # More instances = higher priority (systematic issue)
        volume_bonus = min(cluster.instance_count / 20, 0.3)
        
        return min(base * principle_weight + volume_bonus, 1.0)
    
    def _who_is_affected(self, rule_id: str) -> list[str]:
        """Which user groups are affected by this violation?"""
        impact_map = {
            "button-name": ["screen reader users", "voice control users"],
            "image-alt": ["screen reader users", "users with images disabled"],
            "color-contrast": ["low vision users", "color blind users"],
            "label": ["screen reader users", "voice control users"],
            "link-name": ["screen reader users", "keyboard users"],
            "html-has-lang": ["screen reader users", "translation tool users"],
            "document-title": ["screen reader users", "bookmark users"],
            "aria-hidden-focus": ["keyboard users", "screen reader users"],
        }
        return impact_map.get(rule_id, ["users with disabilities"])
    
    def _assistive_tech_impact(self, rule_id: str) -> str:
        tech_map = {
            "button-name": "JAWS/NVDA will announce 'button' with no label",
            "image-alt": "Screen readers skip image or read filename",
            "color-contrast": "Text unreadable for low vision users",
            "label": "Screen readers can't associate input with its purpose",
            "link-name": "Screen readers announce 'link' with no destination context",
        }
        return tech_map.get(rule_id, "Assistive technology may not convey content correctly")
```

### SEO Specialist

```python
# engine/specialists/seo.py

class SEOSpecialist(DomainSpecialist):
    """
    Expert in search engine optimization.
    Knows: meta tags, heading structure, structured data,
    mobile friendliness, indexability, crawlability.
    """
    
    def domain(self) -> str:
        return "seo"
    
    def enhance_context(self, cluster: Cluster) -> dict:
        return {
            "seo_category": self._categorize(cluster.rule_id),
            "search_engine_impact": self._search_impact(cluster.rule_id),
            "quick_win": self._is_quick_win(cluster.rule_id),
        }
    
    def generate_template_fix(self, cluster: Cluster) -> Fix | None:
        """SEO fixes are often very deterministic."""
        templates = {
            "document-title": {
                "title": "Add descriptive page title",
                "explanation": "Search engines use <title> as the primary ranking signal for a page. Screen readers announce it when users navigate to the page.",
                "root_cause": "Missing or empty <title> element in <head>",
                "fix_pattern": "add_title_tag",
                "confidence": 0.95,
                "validation_steps": ["Verify <title> exists", "Check title is descriptive (not 'Untitled')"],
            },
            "meta-description": {
                "title": "Add meta description",
                "explanation": "Meta descriptions appear in search results. A missing description means search engines will auto-generate one, often poorly.",
                "root_cause": "No <meta name='description'> in <head>",
                "fix_pattern": "add_meta_description",
                "confidence": 0.90,
                "validation_steps": ["Verify meta description exists", "Check length is 120-160 characters"],
            },
            "hreflang": {
                "title": "Add hreflang tags for multilingual content",
                "explanation": "Without hreflang, search engines may serve the wrong language version.",
                "root_cause": "Missing hreflang link elements",
                "fix_pattern": "add_hreflang",
                "confidence": 0.70,
                "validation_steps": ["Verify hreflang values are valid", "Check reciprocal links"],
            },
        }
        
        if cluster.rule_id not in templates:
            return None
        
        tmpl = templates[cluster.rule_id]
        return Fix(
            fix_id=f"fix_{cluster.cluster_id}_seo_tmpl",
            cluster_id=cluster.cluster_id,
            title=tmpl["title"],
            explanation=tmpl["explanation"],
            root_cause=tmpl["root_cause"],
            suggested_before=cluster.representative_snippet,
            suggested_after=self._apply_seo_fix(cluster, tmpl["fix_pattern"]),
            confidence=tmpl["confidence"],
            tier="template",
            tokens_used=0,
            requires_manual_review=True,  # SEO fixes often need human judgment
            validation_steps=tmpl["validation_steps"],
            prompt_version="seo_template_v1",
            generated_at=datetime.utcnow(),
            specialist="seo",
        )
```

### Performance Specialist

```python
# engine/specialists/performance.py

class PerformanceSpecialist(DomainSpecialist):
    """
    Expert in web performance optimization.
    Knows: Core Web Vitals, image optimization, render-blocking resources,
    lazy loading, caching, compression.
    """
    
    def domain(self) -> str:
        return "performance"
    
    def enhance_context(self, cluster: Cluster) -> dict:
        return {
            "core_web_vital": self._related_cwv(cluster.rule_id),
            "estimated_time_savings_ms": self._estimate_savings(cluster),
            "optimization_category": self._categorize(cluster.rule_id),
        }
    
    def generate_template_fix(self, cluster: Cluster) -> Fix | None:
        """Performance fixes: image optimization, lazy loading, etc."""
        templates = {
            "offscreen-images": {
                "title": "Add lazy loading to offscreen images",
                "explanation": "Images below the fold load immediately, blocking the initial render. Adding loading='lazy' defers them until the user scrolls near.",
                "root_cause": "Images missing loading='lazy' attribute",
                "confidence": 0.93,
                "fix_example_before": '<img src="photo.jpg" alt="...">',
                "fix_example_after": '<img src="photo.jpg" alt="..." loading="lazy">',
                "validation_steps": ["Verify images below fold have loading='lazy'", "Ensure above-fold images do NOT have lazy loading"],
            },
            "render-blocking-resources": {
                "title": "Defer non-critical CSS/JS",
                "explanation": "Render-blocking resources delay first paint. Moving non-critical scripts to async/defer improves perceived load time.",
                "root_cause": "Synchronous <script> or <link> tags in <head>",
                "confidence": 0.70,
                "validation_steps": ["Verify critical CSS is inlined", "Check scripts use async or defer"],
            },
            "uses-responsive-images": {
                "title": "Serve appropriately sized images",
                "explanation": "Images larger than their display size waste bandwidth. Use srcset to serve different sizes.",
                "root_cause": "Images served at larger resolution than display size",
                "confidence": 0.60,
                "validation_steps": ["Check image dimensions vs display size", "Verify srcset is present"],
            },
        }
        
        if cluster.rule_id not in templates:
            return None
            
        # ... build Fix object similar to other specialists
```

---

## Module 5: Orchestrator (`engine/orchestrator/`)

The brain that routes clusters to the right specialist and manages token budget.

```python
# engine/orchestrator/orchestrator.py

class EngineOrchestrator:
    """
    Central coordinator for the entire engine.
    
    Flow:
    1. Receive findings from scanner
    2. Deduplicate
    3. Cluster
    4. Route each cluster to the right domain specialist
    5. Generate fixes (template or AI, based on tier)
    6. Validate fixes
    7. Return prioritized results
    """
    
    def __init__(self, config: EngineConfig):
        self.deduplicator = Deduplicator()
        self.clusterer = ClusterEngine()
        self.knowledge = KnowledgeRegistry()
        self.enricher = ClusterEnricher(self.knowledge)
        self.token_budget = TokenBudgetManager(config.max_tokens_per_scan)
        
        # Domain specialists
        self.specialists = {
            "accessibility": AccessibilitySpecialist(self.knowledge),
            "seo": SEOSpecialist(self.knowledge),
            "performance": PerformanceSpecialist(self.knowledge),
        }
        
        # AI pipeline (for Tier 2 & 3)
        self.context_builder = ContextBuilder()
        self.llm_gateway = LLMGateway(config)
        self.output_validator = OutputValidator()
    
    async def process_scan(self, findings: list[Finding]) -> EngineResult:
        """
        Main entry point. Takes raw findings, returns clusters + fixes.
        This is what your friend's backend calls after scanning completes.
        """
        # Step 1: Deduplicate
        deduped = self.deduplicator.deduplicate(findings)
        
        # Step 2: Cluster
        clusters = self.clusterer.cluster(deduped)
        
        # Step 3: Enrich each cluster
        for cluster in clusters:
            cluster = self.enricher.enrich(cluster, len(deduped))
        
        # Step 4: Prioritize and sort
        clusters = self._prioritize(clusters)
        
        # Step 5: Generate fixes for each cluster
        fixes = []
        for cluster in clusters:
            fix = await self._generate_fix(cluster)
            if fix:
                fixes.append(fix)
                cluster.fix_status = "generated"
        
        return EngineResult(
            total_findings=len(findings),
            deduplicated_findings=len(deduped),
            clusters=clusters,
            fixes=fixes,
            token_usage=self.token_budget.get_usage(),
        )
    
    async def _generate_fix(self, cluster: Cluster) -> Fix | None:
        """Route to the right specialist and tier."""
        specialist = self.specialists.get(cluster.category)
        if not specialist:
            return None
        
        # Tier 1: Try template fix first (zero tokens)
        template_fix = specialist.generate_template_fix(cluster)
        if template_fix:
            return template_fix
        
        # Tier 2/3: Need AI — check token budget
        if not self.token_budget.can_afford(cluster.fix_tier):
            return None  # Budget exhausted, skip
        
        # Build context with domain-specific enhancements
        base_context = self.context_builder.build(cluster)
        domain_context = specialist.enhance_context(cluster)
        full_context = {**base_context, **domain_context}
        
        # Call LLM
        tier = cluster.fix_tier or "full_ai"
        prompt = self._select_prompt(tier, cluster.category)
        
        raw_response = await self.llm_gateway.generate(
            prompt=prompt,
            context=full_context,
            tier=tier,
        )
        
        # Track tokens
        self.token_budget.record_usage(raw_response.tokens_used, tier)
        
        # Validate
        fix = self.output_validator.validate_and_parse(raw_response, cluster)
        if fix and specialist.validate_fix(fix, cluster):
            return fix
        
        # Validation failed — retry with stricter prompt or fall back
        return self._fallback_fix(cluster, specialist)
    
    def _prioritize(self, clusters: list[Cluster]) -> list[Cluster]:
        """Sort clusters by priority: severity × impact × specialist score."""
        for cluster in clusters:
            specialist = self.specialists.get(cluster.category)
            if specialist:
                cluster._priority = specialist.get_priority_score(cluster)
        
        return sorted(clusters, key=lambda c: getattr(c, '_priority', 0), reverse=True)
```

### Token Budget Manager

```python
# engine/orchestrator/token_budget.py

class TokenBudgetManager:
    """
    Controls AI spending per scan.
    Ensures we never blow through tokens on one scan.
    """
    
    def __init__(self, max_tokens: int = 50000):
        self.max_tokens = max_tokens
        self.used_tokens = 0
        self.calls = {"template": 0, "light_ai": 0, "full_ai": 0}
        
        # Token cost estimates per tier
        self.tier_costs = {
            "template": 0,
            "light_ai": 800,      # ~800 tokens for small prompt + response
            "full_ai": 3000,      # ~3000 tokens for full context + response
        }
    
    def can_afford(self, tier: str) -> bool:
        estimated = self.tier_costs.get(tier, 3000)
        return (self.used_tokens + estimated) <= self.max_tokens
    
    def record_usage(self, tokens: int, tier: str):
        self.used_tokens += tokens
        self.calls[tier] = self.calls.get(tier, 0) + 1
    
    def get_usage(self) -> dict:
        return {
            "total_tokens": self.used_tokens,
            "max_tokens": self.max_tokens,
            "remaining": self.max_tokens - self.used_tokens,
            "calls_by_tier": self.calls,
            "budget_percent_used": round((self.used_tokens / self.max_tokens) * 100, 1),
        }
```

---

## Module 6: Knowledge Base (`engine/knowledge/`)

This is your **template library** — the single highest-impact module for token savings.

### Accessibility Rules YAML

```yaml
# engine/knowledge/rules/accessibility.yaml
rules:
  - rule_id: "image-alt"
    title: "Images must have alt text"
    wcag_criteria: "1.1.1"
    wcag_url: "https://www.w3.org/WAI/WCAG21/Understanding/non-text-content"
    principle: "perceivable"
    level: "A"
    severity_default: "critical"
    has_template_fix: true
    context_dependent: true  # alt text depends on image context
    common_fix: "Add descriptive alt attribute"
    affected_users: ["screen reader users", "users with images disabled"]
    fix_template:
      title: "Add descriptive alt text to images"
      explanation: "Images without alt text are invisible to screen readers. Users who cannot see the image get no information about its content or purpose."
      root_cause: "Missing alt attribute on <img> elements"
      confidence: 0.85
      manual_review: true  # Human must write the actual alt text
      validation_steps:
        - "Verify alt attribute is present"
        - "Check alt text describes the image content"
        - "Use alt='' for decorative images only"

  - rule_id: "button-name"
    title: "Buttons must have accessible names"
    wcag_criteria: "4.1.2"
    wcag_url: "https://www.w3.org/WAI/WCAG21/Understanding/name-role-value"
    principle: "robust"
    level: "A"
    severity_default: "critical"
    has_template_fix: true
    context_dependent: true  # label depends on button purpose
    common_fix: "Add aria-label or visible text"
    fix_template:
      title: "Add accessible names to buttons"
      explanation: "Screen readers announce buttons by their accessible name. Without one, users hear 'button' with no context about what it does."
      root_cause: "Icon-only buttons without text or aria-label"
      confidence: 0.88
      manual_review: true
      validation_steps:
        - "Verify button has aria-label or visible text"
        - "Check label matches the button's action"
        - "Test with screen reader"

  - rule_id: "html-has-lang"
    title: "HTML must have lang attribute"
    wcag_criteria: "3.1.1"
    principle: "understandable"
    level: "A"
    severity_default: "serious"
    has_template_fix: true
    context_dependent: false  # Always the same fix
    common_fix: "Add lang attribute to <html>"
    fix_template:
      title: "Add language attribute to HTML element"
      explanation: "Screen readers use the lang attribute to select the correct pronunciation. Without it, content may be read in the wrong language."
      root_cause: "Missing lang attribute on <html> element"
      confidence: 0.97
      manual_review: false  # Deterministic fix
      validation_steps:
        - "Verify <html lang='en'> (or appropriate language code)"

  - rule_id: "document-title"
    title: "Page must have a title"
    wcag_criteria: "2.4.2"
    principle: "operable"
    level: "A"
    severity_default: "serious"
    has_template_fix: true
    context_dependent: true
    fix_template:
      title: "Add descriptive page title"
      explanation: "The <title> element is the first thing screen readers announce. It helps users identify the page and appears in browser tabs and bookmarks."
      root_cause: "Missing or empty <title> in <head>"
      confidence: 0.80
      manual_review: true
      validation_steps:
        - "Verify <title> element exists in <head>"
        - "Check title is descriptive and unique"

  - rule_id: "color-contrast"
    title: "Text must meet contrast requirements"
    wcag_criteria: "1.4.3"
    principle: "perceivable"
    level: "AA"
    severity_default: "serious"
    has_template_fix: false  # Needs AI to suggest colors
    context_dependent: true
    common_fix: "Adjust foreground or background color"
    affected_users: ["low vision users", "color blind users"]

  - rule_id: "label"
    title: "Form inputs must have labels"
    wcag_criteria: "1.3.1"
    principle: "perceivable"
    level: "A"
    severity_default: "critical"
    has_template_fix: true
    context_dependent: true
    fix_template:
      title: "Associate labels with form inputs"
      explanation: "Without labels, screen readers cannot tell users what information to enter. Voice control users cannot target the input by name."
      root_cause: "Form inputs without associated <label> elements"
      confidence: 0.85
      manual_review: true
      validation_steps:
        - "Verify each input has a <label> with matching 'for' attribute"
        - "Or verify input has aria-label"

  - rule_id: "link-name"
    title: "Links must have discernible text"
    wcag_criteria: "2.4.4"
    principle: "operable"
    level: "A"
    severity_default: "serious"
    has_template_fix: true
    context_dependent: true
    fix_template:
      title: "Add meaningful text to links"
      explanation: "Screen readers list all links on a page. Links with no text (like bare URLs or icon links) are meaningless in that list."
      root_cause: "Links containing only icons or images without text alternatives"
      confidence: 0.85
      manual_review: true
      validation_steps:
        - "Verify link has visible text or aria-label"
        - "Avoid generic text like 'click here'"

  # Add 40+ more rules following this pattern...
  # Source: https://dequeuniversity.com/rules/axe/4.10
```

### Knowledge Registry Loader

```python
# engine/knowledge/registry.py
import yaml
from pathlib import Path

class KnowledgeRegistry:
    """Loads and provides access to the known-rules template library."""
    
    def __init__(self, rules_dir: str = None):
        self.rules_dir = rules_dir or Path(__file__).parent / "rules"
        self._rules = {}
        self._load_all()
    
    def _load_all(self):
        for yaml_file in self.rules_dir.glob("*.yaml"):
            with open(yaml_file) as f:
                data = yaml.safe_load(f)
                for rule in data.get("rules", []):
                    self._rules[rule["rule_id"]] = rule
    
    def get_rule(self, rule_id: str) -> dict | None:
        return self._rules.get(rule_id)
    
    def has_template(self, rule_id: str) -> bool:
        rule = self._rules.get(rule_id)
        return rule is not None and rule.get("has_template_fix", False)
    
    def is_context_dependent(self, rule_id: str) -> bool:
        rule = self._rules.get(rule_id)
        return rule is not None and rule.get("context_dependent", True)
    
    def get_all_rules(self) -> list[dict]:
        return list(self._rules.values())
    
    def stats(self) -> dict:
        total = len(self._rules)
        with_template = sum(1 for r in self._rules.values() if r.get("has_template_fix"))
        context_dependent = sum(1 for r in self._rules.values() if r.get("context_dependent"))
        return {
            "total_rules": total,
            "with_templates": with_template,
            "deterministic_fixes": with_template - context_dependent,
            "context_dependent": context_dependent,
            "needs_full_ai": total - with_template,
        }
```

---

## Module 7: AI Pipeline (`engine/ai/`)

### LLM Gateway (Provider-Agnostic)

```python
# engine/ai/llm_gateway.py

class LLMGateway:
    """
    Provider-agnostic LLM interface.
    Start with one provider. The abstraction lets you switch later.
    """
    
    def __init__(self, config: EngineConfig):
        self.provider = config.llm_provider  # "openai" | "anthropic" | "gemini"
        self.model = config.llm_model
        self.api_key = config.llm_api_key
    
    async def generate(self, prompt: str, context: dict, tier: str) -> LLMResponse:
        """
        Call the LLM with appropriate parameters based on tier.
        
        Tier "light_ai": lower max_tokens, temperature=0 (deterministic)
        Tier "full_ai": higher max_tokens, temperature=0.2 (slight creativity)
        """
        params = self._tier_params(tier)
        
        formatted_prompt = prompt.format(**context)
        
        # Actual LLM call (implement per provider)
        if self.provider == "openai":
            response = await self._call_openai(formatted_prompt, params)
        elif self.provider == "anthropic":
            response = await self._call_anthropic(formatted_prompt, params)
        else:
            raise ValueError(f"Unknown provider: {self.provider}")
        
        return LLMResponse(
            content=response["content"],
            tokens_used=response["usage"]["total_tokens"],
            model=self.model,
            tier=tier,
        )
    
    def _tier_params(self, tier: str) -> dict:
        if tier == "light_ai":
            return {"max_tokens": 500, "temperature": 0.0}
        else:  # full_ai
            return {"max_tokens": 1500, "temperature": 0.2}
```

### Context Builder

```python
# engine/ai/context_builder.py

class ContextBuilder:
    """
    Builds structured context packets for LLM prompts.
    The goal: give the LLM exactly what it needs, nothing more.
    """
    
    def build(self, cluster: Cluster) -> dict:
        return {
            "rule_id": cluster.rule_id,
            "wcag_criteria": cluster.wcag_criteria or "unknown",
            "severity": cluster.severity,
            "instance_count": cluster.instance_count,
            "html_snippet": self._truncate_snippet(cluster.representative_snippet, 500),
            "affected_selectors": ", ".join(cluster.affected_selectors[:5]),
            "likely_root_cause": cluster.likely_root_cause,
            "impact": cluster.impact,
        }
    
    def _truncate_snippet(self, html: str, max_chars: int) -> str:
        """Keep snippets under max_chars to save tokens."""
        if len(html) <= max_chars:
            return html
        return html[:max_chars] + "... (truncated)"
```

### Prompt Templates

```python
# engine/ai/prompt_templates.py

PROMPTS = {
    # Tier 2: Minimal context, structured response
    "light_ai_v1": """You are an accessibility engineer fixing a WCAG violation.

Rule: {rule_id} (WCAG {wcag_criteria})
Severity: {severity}
HTML: {html_snippet}
Issue: {likely_root_cause}

Return ONLY valid JSON:
{{"title": "short fix title", "explanation": "2 sentences", "suggestedBefore": "current HTML", "suggestedAfter": "fixed HTML", "confidence": 0.0-1.0, "requiresManualReview": true/false, "validationSteps": ["step1", "step2"]}}

Rules: preserve existing attributes, use simplest fix, do NOT invent file paths.""",

    # Tier 3: Full context, detailed reasoning
    "full_ai_v1": """You are a senior accessibility engineer. Analyze this WCAG violation and provide a detailed fix.

## Violation Details
- Rule: {rule_id} (WCAG {wcag_criteria})
- Severity: {severity}
- Instances found: {instance_count}
- Affected selectors: {affected_selectors}

## HTML Context
```html
{html_snippet}
```

## Tool Analysis
Root cause: {likely_root_cause}
Impact: {impact}
{additional_domain_context}

## Your Task
Provide a fix that:
1. Resolves the WCAG violation
2. Preserves all existing functionality
3. Uses the simplest possible solution
4. Does NOT invent source file paths or line numbers

Return ONLY valid JSON:
{{
  "title": "descriptive fix title",
  "explanation": "why this is an accessibility issue and who it affects (3-4 sentences)",
  "rootCause": "technical root cause",
  "suggestedBefore": "exact current HTML",
  "suggestedAfter": "fixed HTML with minimal changes",
  "confidence": 0.0-1.0,
  "requiresManualReview": true/false,
  "validationSteps": ["step 1", "step 2", "step 3"],
  "wcagLink": "relevant WCAG understanding URL"
}}""",

    # SEO-specific prompt
    "seo_ai_v1": """You are an SEO specialist. Fix this SEO issue.

Issue: {rule_id}
HTML: {html_snippet}
Search impact: {search_engine_impact}

Return ONLY valid JSON with: title, explanation, suggestedBefore, suggestedAfter, confidence, validationSteps.""",

    # Performance-specific prompt
    "perf_ai_v1": """You are a web performance engineer. Fix this performance issue.

Issue: {rule_id}
HTML: {html_snippet}
Core Web Vital affected: {core_web_vital}
Estimated savings: {estimated_time_savings_ms}ms

Return ONLY valid JSON with: title, explanation, suggestedBefore, suggestedAfter, confidence, validationSteps.""",
}
```

---

## Module 8: API Layer (`engine/api/`)

These are the FastAPI endpoints your friend's backend and frontend call.

```python
# engine/api/clusters.py
from fastapi import APIRouter, HTTPException

router = APIRouter(prefix="/api", tags=["engine"])

@router.get("/scans/{scan_id}/clusters")
async def get_clusters(scan_id: str):
    """
    Returns clustered findings for a completed scan.
    Called by frontend to display the cluster view.
    """
    # 1. Load findings from DB (your friend stored them in Milestone 3)
    findings = await findings_repo.get_by_scan(scan_id)
    if not findings:
        raise HTTPException(404, "Scan not found or has no findings")
    
    # 2. Run the engine
    result = await orchestrator.process_scan(findings)
    
    # 3. Cache clusters in DB
    await clusters_repo.store(scan_id, result.clusters)
    
    return {
        "scanId": scan_id,
        "totalFindings": result.total_findings,
        "deduplicatedFindings": result.deduplicated_findings,
        "clusters": [c.dict() for c in result.clusters],
        "tokenUsage": result.token_usage,
    }


@router.post("/clusters/{cluster_id}/generate-fix")
async def generate_fix(cluster_id: str):
    """
    Generate an AI fix for a specific cluster.
    Called when user clicks "Generate Fix" button.
    """
    cluster = await clusters_repo.get(cluster_id)
    if not cluster:
        raise HTTPException(404, "Cluster not found")
    
    fix = await orchestrator._generate_fix(cluster)
    if not fix:
        raise HTTPException(500, "Could not generate fix")
    
    await fixes_repo.store(fix)
    return fix.dict()


@router.post("/fixes/{fix_id}/simulate")
async def simulate_fix(fix_id: str):
    """
    Apply fix in sandbox browser and re-run audit to prove it works.
    Called when user clicks "Simulate" or "Verify Fix".
    """
    fix = await fixes_repo.get(fix_id)
    if not fix:
        raise HTTPException(404, "Fix not found")
    
    cluster = await clusters_repo.get(fix.cluster_id)
    result = await simulator.simulate(fix, cluster)
    
    await simulations_repo.store(result)
    return result.dict()
```

---

## 🗄️ Database Schema

```sql
-- Tables YOU own (your friend owns scans, findings)

CREATE TABLE clusters (
    id VARCHAR(20) PRIMARY KEY,
    scan_id VARCHAR(20) NOT NULL REFERENCES scans(id),
    title TEXT NOT NULL,
    rule_id VARCHAR(100) NOT NULL,
    wcag_criteria VARCHAR(20),
    category VARCHAR(20) NOT NULL,          -- accessibility | seo | performance
    severity VARCHAR(20) NOT NULL,
    instance_count INTEGER NOT NULL,
    finding_ids JSONB NOT NULL,              -- Array of finding IDs
    representative_snippet TEXT,
    affected_selectors JSONB,
    likely_root_cause TEXT,
    impact TEXT,
    fix_status VARCHAR(20) DEFAULT 'pending',
    fix_tier VARCHAR(20),
    estimated_score_impact DECIMAL,
    created_at TIMESTAMP DEFAULT NOW()
);

CREATE TABLE fixes (
    id VARCHAR(20) PRIMARY KEY,
    cluster_id VARCHAR(20) NOT NULL REFERENCES clusters(id),
    title TEXT NOT NULL,
    explanation TEXT NOT NULL,
    root_cause TEXT,
    suggested_before TEXT NOT NULL,
    suggested_after TEXT NOT NULL,
    confidence DECIMAL NOT NULL,
    tier VARCHAR(20) NOT NULL,               -- template | light_ai | full_ai
    tokens_used INTEGER DEFAULT 0,
    requires_manual_review BOOLEAN DEFAULT TRUE,
    validation_steps JSONB,
    wcag_link TEXT,
    prompt_version VARCHAR(50),
    specialist VARCHAR(20),                  -- accessibility | seo | performance
    user_decision VARCHAR(20),               -- NULL | approved | rejected
    created_at TIMESTAMP DEFAULT NOW()
);

CREATE TABLE simulations (
    id VARCHAR(20) PRIMARY KEY,
    fix_id VARCHAR(20) NOT NULL REFERENCES fixes(id),
    before_violations INTEGER NOT NULL,
    after_violations INTEGER NOT NULL,
    rule_passed BOOLEAN NOT NULL,
    score_before DECIMAL,
    score_after DECIMAL,
    score_improvement DECIMAL,
    screenshot_before TEXT,
    screenshot_after TEXT,
    is_sandbox BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP DEFAULT NOW()
);

CREATE TABLE prompt_versions (
    id SERIAL PRIMARY KEY,
    name VARCHAR(100) NOT NULL,              -- e.g., "full_ai_v1"
    version VARCHAR(20) NOT NULL,
    template TEXT NOT NULL,
    domain VARCHAR(20),                      -- accessibility | seo | performance
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP DEFAULT NOW()
);

CREATE TABLE token_usage_log (
    id SERIAL PRIMARY KEY,
    scan_id VARCHAR(20) NOT NULL,
    cluster_id VARCHAR(20),
    tier VARCHAR(20) NOT NULL,
    tokens_used INTEGER NOT NULL,
    model VARCHAR(100),
    prompt_version VARCHAR(100),
    created_at TIMESTAMP DEFAULT NOW()
);
```

---

## 🧪 Testing Strategy (Build Without Your Friend)

### Mock Data Generator

```python
# scripts/generate_mock_data.py
"""
Generates realistic normalized findings for development.
Run this FIRST so you can build everything without waiting for your friend.
"""

MOCK_FINDINGS = [
    # Cluster 1: Icon buttons (12 instances — great for clustering demo)
    *[Finding(
        id=f"f_btn_{i}",
        source="axe",
        category="accessibility",
        rule_id="button-name",
        title="Buttons must have discernible text",
        description="Ensures buttons have discernible text",
        severity="critical",
        selectors=[f".icon-btn-{i}"],
        html_snippets=[f'<button class="icon-btn-{i}"><svg>...</svg></button>'],
    ) for i in range(12)],
    
    # Cluster 2: Missing alt text (5 instances)
    *[Finding(
        id=f"f_img_{i}",
        source="axe",
        category="accessibility",
        rule_id="image-alt",
        title="Images must have alternative text",
        description="Ensures <img> elements have alternate text",
        severity="critical",
        selectors=[f".card-img-{i}"],
        html_snippets=[f'<img src="photo{i}.jpg" class="card-img-{i}">'],
    ) for i in range(5)],
    
    # Cluster 3: Color contrast (3 instances)
    Finding(id="f_contrast_1", source="axe", category="accessibility",
            rule_id="color-contrast", title="Color contrast insufficient",
            description="Ensures contrast ratio of at least 4.5:1",
            severity="serious", selectors=[".subtitle"],
            html_snippets=['<p class="subtitle" style="color: #999">Light text</p>']),
    
    # SEO issues
    Finding(id="f_seo_title", source="lighthouse", category="seo",
            rule_id="document-title", title="Document missing title",
            description="Document does not have a <title> element",
            severity="serious", selectors=["html"],
            html_snippets=["<html><head></head>..."]),
    
    Finding(id="f_seo_meta", source="lighthouse", category="seo",
            rule_id="meta-description", title="Missing meta description",
            description="No meta description found",
            severity="moderate", selectors=["head"],
            html_snippets=["<head>...</head>"]),
    
    # Performance issues
    Finding(id="f_perf_img_1", source="lighthouse", category="performance",
            rule_id="offscreen-images", title="Defer offscreen images",
            description="Images below fold should be lazy loaded",
            severity="moderate", selectors=[".hero-bg", ".footer-img"],
            html_snippets=['<img src="large.jpg" class="footer-img">']),
    
    # Duplicate: Lighthouse also reports button-name (should be deduped)
    Finding(id="f_lh_btn_dup", source="lighthouse", category="accessibility",
            rule_id="button-name", title="Buttons do not have accessible name",
            description="Buttons do not have accessible name",
            severity="critical", selectors=[".icon-btn-0"],
            html_snippets=['<button class="icon-btn-0">...</button>']),
]
```

### Test Plan

```
Test Suite                    What It Validates
─────────────────────────────────────────────────────────
test_dedup.py                 Lighthouse+axe duplicates merged correctly
                              axe version is kept over Lighthouse
                              Non-overlapping findings preserved

test_clustering.py            12 icon buttons → 1 cluster
                              Severity is "highest in group"
                              Instance count is accurate
                              Different rules → different clusters

test_specialists.py           Accessibility specialist adds WCAG context
                              SEO specialist adds search impact
                              Template fix generates valid Fix objects
                              Specialist validation catches bad fixes

test_orchestrator.py          Full pipeline: findings → clusters → fixes
                              Token budget is respected
                              Template fixes use 0 tokens
                              Tier selection is correct per rule

test_ai_pipeline.py           Context builder produces correct format
                              Prompt templates format without errors
                              Output validator catches invalid JSON
                              Fallback works when AI fails
```

---

## 📅 Day-by-Day Build Schedule

| Day | Module to Build | Deliverable | Can Test? | Needs Friend? |
|-----|----------------|-------------|-----------|---------------|
| **1** | Models + Mock data + Knowledge YAML | All Pydantic models, 50+ rules in YAML, mock findings | ✅ unit tests | ❌ No |
| **2** | Deduplicator + Clustering engine | `Deduplicator.deduplicate()` + `ClusterEngine.cluster()` | ✅ with mocks | ❌ No |
| **3** | All 3 Domain Specialists | Template fixes for a11y, SEO, perf | ✅ with mocks | ❌ No |
| **4** | Orchestrator + Tier selector + Token budget | Full `process_scan()` pipeline | ✅ end-to-end with mocks | ❌ No |
| **5** | AI pipeline (context builder, prompts, LLM gateway, validator) | Tier 2 + 3 fixes generate real AI responses | ✅ with API key | ❌ No |
| **6** | Sandbox simulator + comparison | DOM patching + re-audit in Playwright | ✅ with demo site | ⚠️ Playwright setup |
| **7** | FastAPI endpoints + DB schema | Working API that frontend can call | ✅ with curl/Postman | ⚠️ DB setup |
| **8** | Integration with friend's scanner + frontend | End-to-end flow | ✅ full system | ✅ Yes |

> [!IMPORTANT]
> **Days 1–5 are completely independent.** You don't need a single line of your friend's code. Build and test using mock data. This is 60% of your total work done before any integration.

---

## 🎯 What Makes This Architecture Special

| Feature | Why It Matters |
|---------|---------------|
| **Domain specialists** | Not a generic "send HTML to GPT" — each domain has expert knowledge |
| **3-tier token optimization** | 40% of fixes cost $0 (templates), 35% cost minimal tokens, only 25% need full AI |
| **Deterministic clustering** | Grouping uses zero AI — reproducible, fast, cheap |
| **Knowledge base** | 50+ pre-written rules means instant fixes for common issues |
| **Provider-agnostic LLM** | Switch between OpenAI/Claude/Gemini without touching engine code |
| **Token budget manager** | Never blow through AI costs on a single scan |
| **Domain validation** | AI can't return nonsense — specialist validates every fix |
| **Modular by design** | Each module testable independently, replaceable independently |

> [!TIP]
> **Start building Day 1 today.** Create the models, write the YAML rules, generate mock data. By the time your friend has Milestone 3 ready, you'll have a fully tested engine waiting to plug in.
