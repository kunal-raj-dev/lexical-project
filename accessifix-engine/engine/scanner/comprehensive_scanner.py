"""
Comprehensive Multi-Matrix Scanner executing Axe-core and specialized domain analyzers in parallel.
"""
import logging
from typing import List, Dict, Any, Tuple
from engine.models import Finding
from engine.scanner.axe_scanner import AxeScanner
from engine.scanner.analyzers.contrast_analyzer import ContrastAnalyzer
from engine.scanner.analyzers.keyboard_auditor import KeyboardAuditor
from engine.scanner.analyzers.aria_validator import ARIAValidator
from engine.scanner.analyzers.structure_analyzer import StructureAnalyzer
from engine.scanner.analyzers.seo_analyzer import SEOAnalyzer
from engine.scanner.analyzers.performance_analyzer import PerformanceAnalyzer

logger = logging.getLogger("accessifix.scanner.comprehensive")


class ComprehensiveScanner:
    """Runs all multi-matrix analyzers on a single rendered Playwright page instance."""

    def __init__(self):
        self.axe_scanner = AxeScanner()
        self.contrast_analyzer = ContrastAnalyzer()
        self.keyboard_auditor = KeyboardAuditor()
        self.aria_validator = ARIAValidator()
        self.structure_analyzer = StructureAnalyzer()
        self.seo_analyzer = SEOAnalyzer()
        self.performance_analyzer = PerformanceAnalyzer()

    async def scan_url_comprehensive(self, url: str) -> Tuple[List[Finding], str]:
        """
        Executes Axe-core and all specialized analyzers.
        Returns (all_findings, screenshot_ref)
        """
        try:
            from playwright.async_api import async_playwright
        except ImportError as exc:
            raise RuntimeError("Playwright is required for live scans. Install dependencies and run `playwright install chromium`.") from exc

        logger.info(f"Running comprehensive multi-matrix scan on URL: {url}")
        all_findings: List[Finding] = []
        screenshot_ref = None

        async with async_playwright() as p:
            try:
                browser = await p.chromium.launch(headless=True)
            except Exception as e:
                logger.error(f"Failed to launch browser: {e}")
                raise RuntimeError("Could not launch Chromium. Run `playwright install chromium` on the API host.") from e

            page = await browser.new_page()
            try:
                await page.goto(url, timeout=30000, wait_until="domcontentloaded")
            except Exception as e:
                logger.error(f"Failed to navigate to {url}: {e}")
                raise RuntimeError(f"Could not load the target URL: {e}") from e

            try:
                # 1. Run Axe-core
                await page.add_script_tag(url=self.axe_scanner.axe_cdn)
                axe_results = await page.evaluate("async () => await axe.run()")

                # Capture screenshot
                try:
                    screenshot_bytes = await page.screenshot(type="jpeg", quality=60, full_page=False)
                    import base64
                    screenshot_ref = f"data:image/jpeg;base64,{base64.b64encode(screenshot_bytes).decode('utf-8')}"
                except Exception:
                    pass

                axe_findings = self.axe_scanner._parse_axe_results(axe_results, url, screenshot_ref)
                all_findings.extend(axe_findings)

                # 2. Run Contrast Analyzer
                contrast_findings = await self.contrast_analyzer.analyze(page)
                all_findings.extend(contrast_findings)

                # 3. Run Keyboard Auditor
                keyboard_findings = await self.keyboard_auditor.analyze(page)
                all_findings.extend(keyboard_findings)

                # 4. Run ARIA Validator
                aria_findings = await self.aria_validator.analyze(page)
                all_findings.extend(aria_findings)

                # 5. Run Structure Analyzer
                structure_findings = await self.structure_analyzer.analyze(page)
                all_findings.extend(structure_findings)

                # 6. Run SEO Analyzer
                seo_findings = await self.seo_analyzer.analyze(page)
                all_findings.extend(seo_findings)

                # 7. Run Performance Analyzer
                perf_findings = await self.performance_analyzer.analyze(page)
                all_findings.extend(perf_findings)

                logger.info(f"Comprehensive scan completed with {len(all_findings)} total multi-tool findings.")
                return all_findings, screenshot_ref

            except Exception as e:
                logger.error(f"Comprehensive scan execution error: {e}")
                raise RuntimeError(f"The audit could not complete: {e}") from e
            finally:
                await browser.close()
