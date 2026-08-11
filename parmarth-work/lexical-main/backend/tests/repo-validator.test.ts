import { describe, it, expect } from "vitest";
import { validateAndParseGitHubUrl } from "../src/services/repo-validator.service.js";
import { AppError } from "../src/utils/errors.js";

describe("repo-validator.service Unit Suite", () => {
  it("should successfully parse valid GitHub repository URLs", () => {
    const res1 = validateAndParseGitHubUrl("https://github.com/example/accessifix-demo");
    expect(res1.owner).toBe("example");
    expect(res1.repo).toBe("accessifix-demo");
    expect(res1.branch).toBe("main");
    expect(res1.canonicalUrl).toBe("https://github.com/example/accessifix-demo");

    const res2 = validateAndParseGitHubUrl("https://github.com/facebook/react.git", "develop");
    expect(res2.owner).toBe("facebook");
    expect(res2.repo).toBe("react");
    expect(res2.branch).toBe("develop");
  });

  it("should parse branch from URL tree path if present", () => {
    const res = validateAndParseGitHubUrl("https://github.com/owner/repo/tree/feature-branch");
    expect(res.owner).toBe("owner");
    expect(res.repo).toBe("repo");
    expect(res.branch).toBe("feature-branch");
  });

  it("should reject non-HTTPS or non-GitHub URLs", () => {
    expect(() => validateAndParseGitHubUrl("git://github.com/owner/repo")).toThrowError(AppError);
    expect(() => validateAndParseGitHubUrl("https://gitlab.com/owner/repo")).toThrowError(AppError);
    expect(() => validateAndParseGitHubUrl("file:///etc/passwd")).toThrowError(AppError);
    expect(() => validateAndParseGitHubUrl("not-a-url")).toThrowError(AppError);
  });
});
