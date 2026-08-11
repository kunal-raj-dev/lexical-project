"""
SEO specialist agent focusing on search metadata and structural signals.
"""
from datetime import datetime, timezone
from typing import Dict, Any, Optional
from engine.models import Cluster, Fix
from engine.specialists.base import DomainSpecialist


class SEOSpecialist(DomainSpecialist):
    """
    Expert in SEO standards, meta tags, titles, headings, and discoverability.
    """

    def __init__(self, knowledge_registry):
        self.knowledge = knowledge_registry

    def domain(self) -> str:
        return "seo"

    def enhance_context(self, cluster: Cluster) -> Dict[str, Any]:
        rule = self.knowledge.get_rule(cluster.rule_id)
        return {
            "seo_category": "metadata" if "meta" in cluster.rule_id or "title" in cluster.rule_id else "structure",
            "search_engine_impact": rule.get("search_impact", "Impairs search index parsing and snippet representation") if rule else "General SEO impact",
            "quick_win": True if cluster.rule_id in ("document-title", "meta-description") else False,
        }

    def generate_template_fix(self, cluster: Cluster) -> Optional[Fix]:
        rule = self.knowledge.get_rule(cluster.rule_id)
        if not rule or not rule.get("has_template_fix"):
            return None

        template = rule["fix_template"]
        snippet = cluster.representative_snippet
        suggested_after = snippet

        if cluster.rule_id == "document-title":
            if "<head>" in snippet:
                suggested_after = snippet.replace("<head>", "<head>\n  <title>Accessible Web Application | AccessiFix</title>")
            else:
                suggested_after = "<title>Accessible Web Application | AccessiFix</title>\n" + snippet
        elif cluster.rule_id == "meta-description":
            if "<head>" in snippet:
                suggested_after = snippet.replace("<head>", '<head>\n  <meta name="description" content="Discover and resolve accessibility issues in modern web applications.">')
            else:
                suggested_after = '<meta name="description" content="Discover and resolve accessibility issues in modern web applications.">\n' + snippet

        return Fix(
            fix_id=f"fix_{cluster.cluster_id}_seo_tmpl",
            cluster_id=cluster.cluster_id,
            title=template["title"],
            explanation=template["explanation"],
            root_cause=template["root_cause"],
            suggested_before=snippet,
            suggested_after=suggested_after,
            confidence=template.get("confidence", 0.90),
            tier="template",
            tokens_used=0,
            requires_manual_review=template.get("manual_review", True),
            validation_steps=template.get("validation_steps", []),
            prompt_version="seo_template_v1",
            generated_at=datetime.now(timezone.utc),
            specialist="seo",
        )

    def validate_fix(self, fix: Fix, cluster: Cluster) -> bool:
        return bool(fix.suggested_after and fix.suggested_after != fix.suggested_before)

    def get_priority_score(self, cluster: Cluster) -> float:
        if cluster.rule_id == "document-title":
            return 0.85
        if cluster.rule_id == "meta-description":
            return 0.65
        return 0.50
