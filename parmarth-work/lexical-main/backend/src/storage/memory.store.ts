import { ScanRecord } from "../types/scan.types.js";
import { logger } from "../utils/logger.js";
import { clearArtifactDir } from "./artifact.store.js";

export interface ScanStore {
  create(scan: ScanRecord): Promise<void>;
  get(scanId: string): Promise<ScanRecord | undefined>;
  update(scanId: string, patch: Partial<ScanRecord>): Promise<void>;
  complete(scanId: string, patch: Partial<ScanRecord>): Promise<void>;
  fail(scanId: string, code: string, message: string): Promise<void>;
  delete(scanId: string): Promise<void>;
}

const RECORD_TTL_MS = 30 * 60 * 1000; // 30 minutes TTL

export class MemoryScanStore implements ScanStore {
  private records = new Map<string, { record: ScanRecord; expiresAt: number }>();
  private cleanupInterval: NodeJS.Timeout;

  constructor() {
    this.cleanupInterval = setInterval(() => {
      this.purgeExpiredRecords();
    }, 60 * 1000);
    this.cleanupInterval.unref();
  }

  async create(scan: ScanRecord): Promise<void> {
    const expiresAt = Date.now() + RECORD_TTL_MS;
    this.records.set(scan.scanId, { record: { ...scan }, expiresAt });
  }

  async get(scanId: string): Promise<ScanRecord | undefined> {
    const entry = this.records.get(scanId);
    if (!entry) return undefined;
    return { ...entry.record };
  }

  async update(scanId: string, patch: Partial<ScanRecord>): Promise<void> {
    const entry = this.records.get(scanId);
    if (!entry) {
      throw new Error(`Scan record '${scanId}' not found in store`);
    }
    entry.record = { ...entry.record, ...patch };
    entry.expiresAt = Date.now() + RECORD_TTL_MS;
  }

  async complete(scanId: string, patch: Partial<ScanRecord>): Promise<void> {
    const entry = this.records.get(scanId);
    if (!entry) {
      throw new Error(`Scan record '${scanId}' not found in store`);
    }
    entry.record = {
      ...entry.record,
      ...patch,
      status: "COMPLETED",
      stage: patch.stage || "SAVING_RESULTS"
    };
    entry.expiresAt = Date.now() + RECORD_TTL_MS;
  }

  async fail(scanId: string, code: string, message: string): Promise<void> {
    const entry = this.records.get(scanId);
    if (!entry) return;
    entry.record = {
      ...entry.record,
      status: "FAILED",
      error: { code, message }
    };
    entry.expiresAt = Date.now() + RECORD_TTL_MS;
  }

  async delete(scanId: string): Promise<void> {
    this.records.delete(scanId);
    await clearArtifactDir(scanId).catch(() => undefined);
  }

  private purgeExpiredRecords(): void {
    const now = Date.now();
    for (const [scanId, { expiresAt }] of this.records.entries()) {
      if (now > expiresAt) {
        logger.info({ scanId }, "Purging expired scan record and artifacts from memory store");
        this.records.delete(scanId);
        clearArtifactDir(scanId).catch(() => undefined);
      }
    }
  }
}

export const scanStore = new MemoryScanStore();
