import fs from "node:fs/promises";
import path from "node:path";
import { RepoSourceMatch } from "../types/cluster.types.js";
import { logger } from "../utils/logger.js";

export type SourceContext = {
  filePath: string;
  startLine: number;
  endLine: number;
  targetLine: number;
  content: string;
  commitSha: string;
};

/**
 * Reads surrounding source lines (radius ± 25 lines) around a matched line
 */
export async function readSourceContext(
  workspacePath: string,
  match: RepoSourceMatch,
  radius = 25
): Promise<SourceContext | null> {
  if (!workspacePath || !match || !match.filePath) {
    return null;
  }

  const absoluteFilePath = path.join(workspacePath, match.filePath);

  // Strict relative path traversal guard
  const root = path.resolve(workspacePath);
  const dest = path.resolve(absoluteFilePath);
  const relative = path.relative(root, dest);

  if (relative.startsWith("..") || path.isAbsolute(relative)) {
    logger.warn({ workspacePath, filePath: match.filePath }, "Path traversal attempt detected in readSourceContext");
    return null;
  }

  try {
    const rawContent = await fs.readFile(absoluteFilePath, "utf8");
    const lines = rawContent.split("\n");

    const targetLine = Math.max(1, Math.min(lines.length, match.lineNumber));
    const startLine = Math.max(1, targetLine - radius);
    const endLine = Math.min(lines.length, targetLine + radius);

    const slice = lines.slice(startLine - 1, endLine);
    const content = slice.map((line, idx) => {
      const currentLineNum = startLine + idx;
      const marker = currentLineNum === targetLine ? " > " : "   ";
      return `${currentLineNum.toString().padStart(4, " ")}${marker}${line}`;
    }).join("\n");

    return {
      filePath: match.filePath,
      startLine,
      endLine,
      targetLine,
      content,
      commitSha: match.commitSha
    };
  } catch (err: any) {
    logger.warn({ err: err.message, filePath: match.filePath }, "Failed to read source context from workspace");
    return null;
  }
}

/**
 * Verifies that AI beforeCode snippet exists uniquely (occurrence == 1) in source file
 */
export async function verifyPatchTarget(
  workspacePath: string,
  filePath: string,
  beforeCode: string
): Promise<{ verified: boolean; occurrenceCount: number; reason?: string }> {
  if (!workspacePath || !filePath || !beforeCode) {
    return { verified: false, occurrenceCount: 0, reason: "Missing required parameter" };
  }

  const absoluteFilePath = path.join(workspacePath, filePath);
  const root = path.resolve(workspacePath);
  const dest = path.resolve(absoluteFilePath);
  const relative = path.relative(root, dest);

  if (relative.startsWith("..") || path.isAbsolute(relative)) {
    return { verified: false, occurrenceCount: 0, reason: "Unsafe relative path traversal attempt" };
  }

  try {
    const content = await fs.readFile(absoluteFilePath, "utf8");
    const count = content.split(beforeCode).length - 1;

    if (count === 1) {
      return { verified: true, occurrenceCount: 1 };
    } else if (count === 0) {
      return { verified: false, occurrenceCount: 0, reason: "beforeCode not found in source file" };
    } else {
      return { verified: false, occurrenceCount: count, reason: `Ambiguous patch: beforeCode matches ${count} occurrences` };
    }
  } catch (err: any) {
    return { verified: false, occurrenceCount: 0, reason: err.message };
  }
}
