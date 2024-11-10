import pQueue from 'p-queue';
import pRetry from 'p-retry';

export class RateLimitedQueue {
  private queue: pQueue;

  constructor() {
    this.queue = new pQueue({ concurrency: 5, interval: 3000 });
  }

  async schedule<T>(task: () => Promise<T>, retries: number = 3): Promise<T> {
    return this.queue.add(() =>
      pRetry(task, {
        retries,
        minTimeout: 1000,
        maxTimeout: 5000,
        factor: 2
      })
    ) as Promise<T>;
  }
}
