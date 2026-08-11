"""
Generates realistic normalized test findings (32 findings, spanning 3 domains, with repeated clusters & duplicates).
"""
import json
import os
from pathlib import Path

MOCK_FINDINGS = [
    # === ACCESSIBILITY: 12 icon buttons (should cluster into 1) ===
    *[{
        "id": f"f_btn_{i:02d}",
        "source": "axe",
        "category": "accessibility",
        "rule_id": "button-name",
        "title": "Buttons must have discernible text",
        "description": "Ensures buttons have discernible text",
        "severity": "critical",
        "selectors": [f".icon-btn-{i}"],
        "html_snippets": [f'<button class="icon-btn-{i}"><svg><path d="M10 10"/></svg></button>'],
        "help_url": "https://dequeuniversity.com/rules/axe/4.10/button-name",
        "dom_path": f"body > nav > div.toolbar > button.icon-btn-{i}",
    } for i in range(12)],

    # === ACCESSIBILITY: 5 missing alt texts (should cluster into 1) ===
    *[{
        "id": f"f_img_{i:02d}",
        "source": "axe",
        "category": "accessibility",
        "rule_id": "image-alt",
        "title": "Images must have alternative text",
        "description": "Ensures <img> elements have alternate text",
        "severity": "critical",
        "selectors": [f".card-img-{i}"],
        "html_snippets": [f'<img src="photo{i}.jpg" class="card-img-{i}">'],
        "help_url": "https://dequeuniversity.com/rules/axe/4.10/image-alt",
    } for i in range(5)],

    # === ACCESSIBILITY: 3 color contrast issues ===
    *[{
        "id": f"f_contrast_{i:02d}",
        "source": "axe",
        "category": "accessibility",
        "rule_id": "color-contrast",
        "title": "Elements must meet color contrast ratio thresholds",
        "description": "Ensures contrast ratio of at least 4.5:1",
        "severity": "serious",
        "selectors": [f".text-light-{i}"],
        "html_snippets": [f'<p class="text-light-{i}" style="color: #aaa; background: #fff;">Faded text</p>'],
    } for i in range(3)],

    # === ACCESSIBILITY: 1 missing lang ===
    {
        "id": "f_lang_01",
        "source": "axe",
        "category": "accessibility",
        "rule_id": "html-has-lang",
        "title": "html element must have a lang attribute",
        "description": "<html> element does not have a lang attribute",
        "severity": "serious",
        "selectors": ["html"],
        "html_snippets": ["<html><head>...</head><body>...</body></html>"],
    },

    # === ACCESSIBILITY: 4 missing form labels ===
    *[{
        "id": f"f_label_{i:02d}",
        "source": "axe",
        "category": "accessibility",
        "rule_id": "label",
        "title": "Form elements must have labels",
        "description": "Ensures every form element has a label",
        "severity": "critical",
        "selectors": [f"#input-{i}"],
        "html_snippets": [f'<input type="text" id="input-{i}" placeholder="Enter...">'],
    } for i in range(4)],

    # === ACCESSIBILITY: 1 missing link name ===
    {
        "id": "f_link_01",
        "source": "axe",
        "category": "accessibility",
        "rule_id": "link-name",
        "title": "Links must have discernible text",
        "description": "Ensures links have discernible text",
        "severity": "serious",
        "selectors": [".social-link"],
        "html_snippets": ['<a href="https://twitter.com" class="social-link"><i class="fa fa-twitter"></i></a>'],
    },

    # === SEO: missing title ===
    {
        "id": "f_seo_title_01",
        "source": "lighthouse",
        "category": "seo",
        "rule_id": "document-title",
        "title": "Document doesn't have a <title> element",
        "description": "The title gives screen reader users an overview of the page",
        "severity": "serious",
        "selectors": ["head"],
        "html_snippets": ["<head><meta charset='utf-8'></head>"],
    },

    # === SEO: missing meta description ===
    {
        "id": "f_seo_meta_01",
        "source": "lighthouse",
        "category": "seo",
        "rule_id": "meta-description",
        "title": "Document does not have a meta description",
        "description": "Meta descriptions may be included in search results",
        "severity": "moderate",
        "selectors": ["head"],
        "html_snippets": ["<head><title>My Page</title></head>"],
    },

    # === PERFORMANCE: 2 offscreen images ===
    *[{
        "id": f"f_perf_lazy_{i:02d}",
        "source": "lighthouse",
        "category": "performance",
        "rule_id": "offscreen-images",
        "title": "Defer offscreen images",
        "description": "Consider lazy-loading offscreen images",
        "severity": "moderate",
        "selectors": [f".below-fold-img-{i}"],
        "html_snippets": [f'<img src="large-photo-{i}.jpg" class="below-fold-img-{i}" width="1200">'],
    } for i in range(2)],

    # === DUPLICATE 1: Lighthouse reports same button-name (should be deduped) ===
    {
        "id": "f_lh_btn_dup_01",
        "source": "lighthouse",
        "category": "accessibility",
        "rule_id": "button-name",
        "title": "Buttons do not have an accessible name",
        "description": "Buttons do not have an accessible name",
        "severity": "critical",
        "selectors": [".icon-btn-0"],
        "html_snippets": ['<button class="icon-btn-0">...</button>'],
    },
    # === DUPLICATE 2: Lighthouse reports same image-alt ===
    {
        "id": "f_lh_img_dup_01",
        "source": "lighthouse",
        "category": "accessibility",
        "rule_id": "image-alt",
        "title": "Image elements do not have [alt] attributes",
        "description": "Informative elements should aim for short, descriptive alt text",
        "severity": "critical",
        "selectors": [".card-img-0"],
        "html_snippets": ['<img src="photo0.jpg" class="card-img-0">'],
    },
]


def generate():
    base_dir = Path(__file__).resolve().parent.parent
    out_dir = base_dir / "tests" / "mock_data"
    out_dir.mkdir(parents=True, exist_ok=True)
    out_file = out_dir / "findings.json"

    with open(out_file, "w", encoding="utf-8") as f:
        json.dump(MOCK_FINDINGS, f, indent=2)

    print(f"Generated {len(MOCK_FINDINGS)} mock findings -> {out_file}")
    return MOCK_FINDINGS


if __name__ == "__main__":
    generate()
