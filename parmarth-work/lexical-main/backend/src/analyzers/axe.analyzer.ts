import AxeBuilderPkg from "@axe-core/playwright";
import { Page } from "playwright";

const AxeBuilder = (AxeBuilderPkg as any).default || AxeBuilderPkg;

export type AxeResultData = {
  violations: any[];
  incomplete: any[];
  passesCount: number;
  inapplicableCount: number;
};

export class AxeAnalyzer {
  async analyze(page: Page): Promise<AxeResultData> {
    const results = await new (AxeBuilder as any)({ page })
      .withTags(["wcag2a", "wcag2aa", "best-practice"])
      .analyze();

    return {
      violations: results.violations || [],
      incomplete: results.incomplete || [],
      passesCount: results.passes ? results.passes.length : 0,
      inapplicableCount: results.inapplicable ? results.inapplicable.length : 0
    };
  }
}
