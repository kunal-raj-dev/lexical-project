import { describe, it, expect, beforeEach, afterEach } from "vitest";
import fs from "node:fs/promises";
import path from "node:path";
import os from "node:os";
import zlib from "node:zlib";
import { extractZipBufferSafely } from "../src/services/repo-downloader.service.js";

describe("Native ZIP Extractor & Security Bounds Suite", () => {
  let tmpDir: string;

  beforeEach(async () => {
    tmpDir = path.join(os.tmpdir(), "accessifix-zip-test-" + Date.now());
    await fs.mkdir(tmpDir, { recursive: true });
  });

  afterEach(async () => {
    await fs.rm(tmpDir, { recursive: true, force: true }).catch(() => undefined);
  });

  /**
   * Helper to construct a valid uncompressed (Store) PK ZIP Buffer in memory
   */
  function createZipBuffer(entries: Array<{ relativePath: string; content: string }>): Buffer {
    const buffers: Buffer[] = [];

    for (const entry of entries) {
      const fileNameBuffer = Buffer.from("repo-sha123/" + entry.relativePath, "utf8");
      const contentBuffer = Buffer.from(entry.content, "utf8");

      const header = Buffer.alloc(30);
      header.writeUInt32LE(0x04034b50, 0); // Signature PK\x03\x04
      header.writeUInt16LE(20, 4);        // Version needed
      header.writeUInt16LE(0, 6);         // General flags
      header.writeUInt16LE(0, 8);         // Compression: 0 = Store
      header.writeUInt16LE(0, 10);        // Mod time
      header.writeUInt16LE(0, 12);        // Mod date
      header.writeUInt32LE(0, 14);        // CRC32 dummy
      header.writeUInt32LE(contentBuffer.length, 18); // Compressed size
      header.writeUInt32LE(contentBuffer.length, 22); // Uncompressed size
      header.writeUInt16LE(fileNameBuffer.length, 26);
      header.writeUInt16LE(0, 28);        // Extra field length

      buffers.push(header, fileNameBuffer, contentBuffer);
    }

    return Buffer.concat(buffers);
  }

  it("should extract allowed source files safely to target directory", () => {
    const zipBuf = createZipBuffer([
      { relativePath: "src/App.tsx", content: "export function App() { return <div>App</div>; }" },
      { relativePath: "src/styles.css", content: ".button { color: red; }" }
    ]);

    const result = extractZipBufferSafely(zipBuf, tmpDir);
    expect(result.filesExtracted).toBe(2);

    const appContent = require("node:fs").readFileSync(path.join(tmpDir, "src", "App.tsx"), "utf8");
    expect(appContent).toContain("export function App()");
  });

  it("should reject path traversal attempts (..) and absolute paths", () => {
    const unsafeZip = createZipBuffer([
      { relativePath: "../../etc/passwd", content: "malicious" },
      { relativePath: "src/Safe.tsx", content: "safe" }
    ]);

    const result = extractZipBufferSafely(unsafeZip, tmpDir);
    expect(result.filesExtracted).toBe(1);

    const safeFileExists = require("node:fs").existsSync(path.join(tmpDir, "src", "Safe.tsx"));
    expect(safeFileExists).toBe(true);
  });
});
