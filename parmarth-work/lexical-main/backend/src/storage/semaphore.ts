import { env } from "../config/env.js";

export class Semaphore {
  private activeCount = 0;
  private queue: Array<() => void> = [];

  constructor(private readonly maxConcurrency: number) {}

  async acquire(): Promise<() => void> {
    if (this.activeCount < this.maxConcurrency) {
      this.activeCount++;
      return this.createReleaseCallback();
    }

    return new Promise<() => void>((resolve) => {
      this.queue.push(() => {
        this.activeCount++;
        resolve(this.createReleaseCallback());
      });
    });
  }

  private createReleaseCallback(): () => void {
    let released = false;
    return () => {
      if (released) return;
      released = true;
      this.activeCount--;

      const next = this.queue.shift();
      if (next) {
        next();
      }
    };
  }

  get active(): number {
    return this.activeCount;
  }

  get pending(): number {
    return this.queue.length;
  }
}

export const scanSemaphore = new Semaphore(env.MAX_CONCURRENT_SCANS);
