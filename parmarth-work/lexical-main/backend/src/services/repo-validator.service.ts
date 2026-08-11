import { AppError } from "../utils/errors.js";

export type ParsedRepoUrl = {
  owner: string;
  repo: string;
  branch: string;
  canonicalUrl: string;
};

export function validateAndParseGitHubUrl(rawUrl: string, requestedBranch?: string): ParsedRepoUrl {
  if (!rawUrl || typeof rawUrl !== "string") {
    throw new AppError("INVALID_URL", "Repository URL must be a non-empty string", 400);
  }

  let parsed: URL;
  try {
    parsed = new URL(rawUrl.trim());
  } catch {
    throw new AppError("INVALID_URL", "Invalid repository URL format", 400);
  }

  if (parsed.protocol !== "https:") {
    throw new AppError("UNSUPPORTED_PROTOCOL", "Only HTTPS GitHub repository URLs are allowed", 400);
  }

  if (parsed.hostname.toLowerCase() !== "github.com") {
    throw new AppError("INVALID_URL", "Repository host must be github.com", 400);
  }

  // Remove leading and trailing slashes
  const pathParts = parsed.pathname.split("/").filter(Boolean);
  const part0 = pathParts[0];
  const part1 = pathParts[1];

  if (!part0 || !part1 || pathParts.length < 2) {
    throw new AppError("INVALID_URL", "GitHub repository URL must be in format 'https://github.com/owner/repo'", 400);
  }

  const owner = part0.trim();
  const repo = part1.replace(/\.git$/i, "").trim();

  if (!owner || !repo || !/^[a-zA-Z0-9_.-]+$/.test(owner) || !/^[a-zA-Z0-9_.-]+$/.test(repo)) {
    throw new AppError("INVALID_URL", "Invalid GitHub owner or repository name", 400);
  }

  // Default branch to requestedBranch or 'main'
  let branch = requestedBranch?.trim() || "main";
  const part3 = pathParts[3];
  if (pathParts.length >= 4 && pathParts[2] === "tree" && part3) {
    branch = part3.trim();
  }

  const canonicalUrl = `https://github.com/${owner}/${repo}`;

  return {
    owner,
    repo,
    branch,
    canonicalUrl
  };
}
