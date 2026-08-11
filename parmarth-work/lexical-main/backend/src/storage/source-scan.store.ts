import fs from "node:fs/promises";
import { env } from "../config/env.js";
import { SourceScanRecord } from "../types/source-scan.types.js";
import { logger } from "../utils/logger.js";

class SourceScanMemoryStore {
  private records = new Map<string, SourceScanRecord>();
  private cleanupInterval: NodeJS.Timeout;

  constructor() {
    // Periodic background TTL cleanup every 60 seconds
    this.cleanupInterval = setInterval(() => {
      void this.purgeExpiredRecords();
    }, 60_000);

    // Unref so timer doesn't block process exit in tests
    if (this.cleanupInterval.unref) {
      this.cleanupInterval.unref();
    }
  }

  async create(record: SourceScanRecord): Promise<void> {
    this.records.set(record.sourceScanId, record);
  }

  async get(sourceScanId: string): Promise<SourceScanRecord | null> {
    const record = this.records.get(sourceScanId);
    if (!record) return null;

    if (Date.now() > record.expiresAt) {
      await this.delete(sourceScanId);
      return null;
    }
    return record;
  }

  async getByScanId(scanId: string): Promise<SourceScanRecord | null> {
    for (const record of this.records.values()) {
      if (record.scanId === scanId) {
        if (Date.now() > record.expiresAt) {
          await this.delete(record.sourceScanId);
          return null;
        }
        return record;
      }
    }
    return null;
  }

  async update(sourceScanId: string, patch: Partial<SourceScanRecord>): Promise<void> {
    const record = this.records.get(sourceScanId);
    if (!record) return;

    this.records.set(sourceScanId, {
      ...record,
      ...patch
    });
  }

  async deleteWorkspace(workspacePath?: string): Promise<void> {
    if (!workspacePath) return;
    try {
      await fs.rm(workspacePath, { recursive: true, force: true });
      logger.info({ workspacePath }, "Source workspace cleaned up successfully");
    } catch (err) {
      logger.warn({ workspacePath, err }, "Failed to delete source workspace directory");
    }
  }

  async delete(sourceScanId: string): Promise<void> {
    const record = this.records.get(sourceScanId);
    if (record) {
      if (record.workspacePath) {
        await this.deleteWorkspace(record.workspacePath);
      }
      this.records.delete(sourceScanId);
    }
  }

  async purgeExpiredRecords(): Promise<void> {
    const now = Date.now();
    for (const [id, record] of Array.from(this.records.entries())) {
      if (now > record.expiresAt) {
        logger.info({ sourceScanId: id, scanId: record.scanId }, "Purging expired source scan workspace");
        await this.delete(id);
      }
    }
  }
}

export const sourceScanStore = new SourceScanMemoryStore();
