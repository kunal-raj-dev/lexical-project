import fs from "node:fs/promises";
import fsSync from "node:fs";
import path from "node:path";
import os from "node:os";
import zlib from "node:zlib";
import { env } from "../config/env.js";
import { ParsedRepoUrl } from "./repo-validator.service.js";
import { AppError } from "../utils/errors.js";
import { logger } from "../utils/logger.js";

export type DownloadedRepoResult = {
  owner: string;
  repo: string;
  branch: string;
  commitSha: string;
  workspacePath: string;
  filesDiscovered: number;
  filesExtracted: number;
};

const ALLOWED_SOURCE_EXTENSIONS = new Set([
  ".tsx", ".jsx", ".ts", ".js", ".html", ".css", ".scss", ".json"
]);

const IGNORED_DIR_NAMES = new Set([
  "node_modules", ".git", "dist", "build", ".next", ".nuxt", "coverage", ".cache", "vendor"
]);

export async function resolveGitHubCommitSha(
  owner: string,
  repo: string,
  requestedBranch?: string
): Promise<{ resolvedBranch: string; commitSha: string }> {
  const headers = {
    "User-Agent": env.USER_AGENT,
    "Accept": "application/vnd.github.v3+json"
  };

  let targetBranch = requestedBranch?.trim();

  // 1. Query repository metadata for default branch if requestedBranch is omitted or default
  if (!targetBranch || targetBranch === "main") {
    const repoMetaUrl = `https://api.github.com/repos/${owner}/${repo}`;
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.signal.aborted || controller.abort(), env.MAX_REPO_DOWNLOAD_TIMEOUT_MS);

    try {
      const metaRes = await fetch(repoMetaUrl, { headers, signal: controller.signal });
      if (metaRes.ok) {
        const metaData = (await metaRes.json()) as { default_branch?: string };
        if (metaData.default_branch && !requestedBranch) {
          targetBranch = metaData.default_branch;
        }
      }
    } catch {
      // Fallback gracefully
    } finally {
      clearTimeout(timeout);
    }
  }

  targetBranch = targetBranch || "main";

  // 2. Query exact commit SHA for targetBranch
  const commitUrl = `https://api.github.com/repos/${owner}/${repo}/commits/${encodeURIComponent(targetBranch)}`;
  const commitController = new AbortController();
  const commitTimeout = setTimeout(() => commitController.signal.aborted || commitController.abort(), env.MAX_REPO_DOWNLOAD_TIMEOUT_MS);

  try {
    const commitRes = await fetch(commitUrl, { headers, signal: commitController.signal });
    if (!commitRes.ok) {
      if (commitRes.status === 404) {
        throw new AppError("NOT_FOUND", `Branch '${targetBranch}' was not found in repository '${owner}/${repo}'`, 404);
      }
      throw new AppError("INTERNAL_ERROR", `Failed to resolve commit SHA for branch '${targetBranch}'`, 502);
    }
    const commitData = (await commitRes.json()) as { sha?: string };
    if (!commitData.sha) {
      throw new AppError("INTERNAL_ERROR", "GitHub API returned invalid commit payload", 502);
    }
    return {
      resolvedBranch: targetBranch,
      commitSha: commitData.sha
    };
  } catch (err: any) {
    if (err instanceof AppError) throw err;
    if (err.name === "AbortError") {
      throw new AppError("TIMEOUT", `GitHub API commit resolution timed out after ${env.MAX_REPO_DOWNLOAD_TIMEOUT_MS}ms`, 504);
    }
    throw new AppError("INTERNAL_ERROR", `Failed to query GitHub commit API: ${err.message}`, 502);
  } finally {
    clearTimeout(commitTimeout);
  }
}

export async function downloadAndExtractRepo(
  scanId: string,
  parsedRepo: ParsedRepoUrl,
  resolvedSha: string
): Promise<DownloadedRepoResult> {
  const zipUrl = `https://api.github.com/repos/${parsedRepo.owner}/${parsedRepo.repo}/zipball/${resolvedSha}`;
  const headers = {
    "User-Agent": env.USER_AGENT,
    "Accept": "application/vnd.github.v3+json"
  };

  logger.info({ scanId, repo: `${parsedRepo.owner}/${parsedRepo.repo}`, sha: resolvedSha }, "Downloading GitHub zipball archive...");

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.signal.aborted || controller.abort(), env.MAX_REPO_DOWNLOAD_TIMEOUT_MS);

  let response: Response;
  try {
    response = await fetch(zipUrl, { headers, signal: controller.signal });
  } catch (err: any) {
    clearTimeout(timeout);
    if (err.name === "AbortError") {
      throw new AppError("TIMEOUT", `Repository archive download timed out after ${env.MAX_REPO_DOWNLOAD_TIMEOUT_MS}ms`, 504);
    }
    throw new AppError("INTERNAL_ERROR", `Failed to download repository zipball: ${err.message}`, 502);
  } finally {
    clearTimeout(timeout);
  }

  if (!response.ok) {
    throw new AppError("INTERNAL_ERROR", `GitHub zipball download failed with HTTP ${response.status}`, 502);
  }

  const arrayBuffer = await response.arrayBuffer();
  const zipBuffer = Buffer.from(arrayBuffer);

  if (zipBuffer.byteLength > env.MAX_REPO_ZIP_BYTES) {
    throw new AppError("PAGE_TOO_LARGE", `Repository archive size (${zipBuffer.byteLength} bytes) exceeds maximum allowed limit of ${env.MAX_REPO_ZIP_BYTES} bytes`, 413);
  }

  // Create isolated temp workspace directory outside public/artifacts
  const workspacePath = path.join(os.tmpdir(), "accessifix-source-scans", `scan_${scanId}`);
  await fs.mkdir(workspacePath, { recursive: true });

  const { filesDiscovered, filesExtracted } = extractZipBufferSafely(zipBuffer, workspacePath);

  logger.info({ scanId, filesDiscovered, filesExtracted, workspacePath }, "Source repository extracted successfully");

  return {
    owner: parsedRepo.owner,
    repo: parsedRepo.repo,
    branch: parsedRepo.branch,
    commitSha: resolvedSha,
    workspacePath,
    filesDiscovered,
    filesExtracted
  };
}

/**
 * Native PK Zip Extractor with strict Zip-Bomb & Path Traversal Guards
 */
export function extractZipBufferSafely(
  zipBuffer: Buffer,
  targetDir: string
): { filesDiscovered: number; filesExtracted: number } {
  let offset = 0;
  let filesDiscovered = 0;
  let filesExtracted = 0;
  let totalExtractedBytes = 0;

  const root = path.resolve(targetDir);

  while (offset < zipBuffer.length - 30) {
    // Check for Local File Header Signature (0x04034b50 -> 'PK\x03\x04')
    if (zipBuffer.readUInt32LE(offset) !== 0x04034b50) {
      break;
    }

    const compressionMethod = zipBuffer.readUInt16LE(offset + 8);
    const compressedSize = zipBuffer.readUInt32LE(offset + 18);
    const uncompressedSize = zipBuffer.readUInt32LE(offset + 22);
    const filenameLen = zipBuffer.readUInt16LE(offset + 26);
    const extraLen = zipBuffer.readUInt16LE(offset + 28);

    const dataOffset = offset + 30 + filenameLen + extraLen;

    // Strict ZIP buffer bounds validation
    if (
      dataOffset < 0 ||
      compressedSize < 0 ||
      dataOffset + compressedSize > zipBuffer.length
    ) {
      break;
    }

    const rawFilename = zipBuffer.toString("utf8", offset + 30, offset + 30 + filenameLen);

    offset = dataOffset + compressedSize;
    filesDiscovered++;

    if (filesExtracted >= env.MAX_REPO_FILE_COUNT) {
      break;
    }

    // Strip top-level zip root folder (GitHub includes owner-repo-sha prefix)
    const normalizedParts = rawFilename.replace(/\\/g, "/").split("/").filter(Boolean);
    if (normalizedParts.length <= 1) {
      continue;
    }

    const relativePath = normalizedParts.slice(1).join("/");
    const ext = path.extname(relativePath).toLowerCase();

    // Strict relative path traversal guard
    const destination = path.resolve(root, relativePath);
    const relative = path.relative(root, destination);
    if (
      relative.startsWith("..") ||
      path.isAbsolute(relative) ||
      relativePath.includes("\0") ||
      /^[a-zA-Z]:/.test(relativePath)
    ) {
      continue;
    }

    // Skip ignored directories
    if (normalizedParts.some((part) => IGNORED_DIR_NAMES.has(part))) {
      continue;
    }

    // Filter for allowed source file extensions
    if (!ALLOWED_SOURCE_EXTENSIONS.has(ext)) {
      continue;
    }

    if (uncompressedSize > env.MAX_REPO_SOURCE_FILE_BYTES) {
      continue;
    }

    if (totalExtractedBytes + uncompressedSize > env.MAX_REPO_TOTAL_SOURCE_BYTES) {
      break;
    }

    let uncompressedData: Buffer;
    const compressedData = zipBuffer.subarray(dataOffset, dataOffset + compressedSize);

    try {
      if (compressionMethod === 0) {
        uncompressedData = compressedData;
      } else if (compressionMethod === 8) {
        uncompressedData = zlib.inflateRawSync(compressedData);
      } else {
        continue;
      }
    } catch {
      continue;
    }

    // Write file synchronously using node fs (ESM import fsSync!)
    try {
      const dir = path.dirname(destination);
      fsSync.mkdirSync(dir, { recursive: true });
      fsSync.writeFileSync(destination, uncompressedData);
      filesExtracted++;
      totalExtractedBytes += uncompressedData.length;
    } catch {
      // Ignore write errors for individual files
    }
  }

  return { filesDiscovered, filesExtracted };
}
