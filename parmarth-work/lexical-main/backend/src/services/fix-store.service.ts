import { CachedClusterFix, FixCacheKey } from "../types/cluster.types.js";
import { logger } from "../utils/logger.js";

export interface FixStore {
  get(cacheKey: FixCacheKey): Promise<CachedClusterFix | undefined>;
  set(cacheKey: FixCacheKey, value: CachedClusterFix): Promise<void>;
  delete(cacheKey: FixCacheKey): Promise<void>;
  clear(): Promise<void>;
}

export class MemoryFixStore implements FixStore {
  private store: Map<FixCacheKey, CachedClusterFix> = new Map();

  async get(cacheKey: FixCacheKey): Promise<CachedClusterFix | undefined> {
    const item = this.store.get(cacheKey);
    if (!item) return undefined;

    if (item.expiresAt && new Date(item.expiresAt).getTime() < Date.now()) {
      this.store.delete(cacheKey);
      return undefined;
    }

    return item;
  }

  async set(cacheKey: FixCacheKey, value: CachedClusterFix): Promise<void> {
    this.store.set(cacheKey, value);
    logger.debug({ cacheKey, clusterFingerprint: value.clusterFingerprint }, "Cached cluster fix recommendation");
  }

  async delete(cacheKey: FixCacheKey): Promise<void> {
    this.store.delete(cacheKey);
  }

  async clear(): Promise<void> {
    this.store.clear();
  }
}

export const fixStore = new MemoryFixStore();
