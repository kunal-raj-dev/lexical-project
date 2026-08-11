import fs from "node:fs/promises";
import path from "node:path";
import { env } from "../config/env.js";
import { EvidenceManifest } from "../types/scan.types.js";

const BASE_ARTIFACTS_DIR = path.resolve("artifacts", "scans");

export async function ensureScanArtifactDir(scanId: string): Promise<string> {
  const dir = path.join(BASE_ARTIFACTS_DIR, scanId);
  await fs.mkdir(dir, { recursive: true });
  if (env.STORE_RAW_ANALYZER_OUTPUT) {
    await fs.mkdir(path.join(dir, "raw"), { recursive: true });
  }
  return dir;
}

export async function writeArtifactFile(
  scanId: string,
  relativePath: string,
  data: string | Buffer
): Promise<string> {
  const dir = await ensureScanArtifactDir(scanId);
  const targetPath = path.join(dir, relativePath);
  await fs.mkdir(path.dirname(targetPath), { recursive: true });
  await fs.writeFile(targetPath, data);
  return targetPath;
}

export async function getArtifactFilePath(scanId: string, relativePath: string): Promise<string | null> {
  const targetPath = path.join(BASE_ARTIFACTS_DIR, scanId, relativePath);
  try {
    const stat = await fs.stat(targetPath);
    if (stat.isFile()) return targetPath;
  } catch {
    return null;
  }
  return null;
}

export async function writeManifest(
  scanId: string,
  files: Record<string, string>
): Promise<EvidenceManifest> {
  const normalizedFiles = {
    hero: files.heroScreenshot || "hero.png",
    fullPage: files.fullPageScreenshot || "full-page.png",
    dom: files.domSnapshot || "dom.html",
    console: files.consoleMessages || "console.json",
    network: files.networkLogs || "network.json"
  };

  const routes = {
    hero: `/api/v1/scans/${scanId}/evidence/hero`,
    fullPage: `/api/v1/scans/${scanId}/evidence/full-page`,
    dom: `/api/v1/scans/${scanId}/evidence/dom`,
    manifest: `/api/v1/scans/${scanId}/evidence/manifest`
  };

  const manifestData = {
    scanId,
    files: normalizedFiles,
    routes,
    createdAt: new Date().toISOString()
  };

  await writeArtifactFile(scanId, "manifest.json", JSON.stringify(manifestData, null, 2));

  return {
    scanId,
    manifest: `/api/v1/scans/${scanId}/evidence/manifest`,
    hero: files.heroScreenshot ? `/api/v1/scans/${scanId}/evidence/hero` : undefined,
    fullPage: files.fullPageScreenshot ? `/api/v1/scans/${scanId}/evidence/full-page` : undefined,
    dom: files.domSnapshot ? `/api/v1/scans/${scanId}/evidence/dom` : undefined,
    console: files.consoleMessages ? `/api/v1/scans/${scanId}/evidence/console` : undefined,
    network: files.networkLogs ? `/api/v1/scans/${scanId}/evidence/network` : undefined,
    files: normalizedFiles,
    routes
  };
}

export async function clearArtifactDir(scanId: string): Promise<void> {
  const dir = path.join(BASE_ARTIFACTS_DIR, scanId);
  await fs.rm(dir, { recursive: true, force: true }).catch(() => undefined);
}
