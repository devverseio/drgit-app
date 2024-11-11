import pQueue, { Options, QueueAddOptions } from 'p-queue';
import PriorityQueue from 'p-queue/dist/priority-queue';
import pRetry, { Options as pRetryOption } from 'p-retry';

export class RateLimitedQueue {
  private queue: pQueue;

  constructor(pQueueOptions: Options<PriorityQueue, QueueAddOptions> = { concurrency: 5, interval: 3000 }) {
    this.queue = new pQueue(pQueueOptions);
  }

  async schedule<T>(
    task: () => Promise<T>,
    retryOptions: pRetryOption = { minTimeout: 1000, maxTimeout: 5000, retries: 3, factor: 2 }
  ): Promise<T> {
    return this.queue.add(() => pRetry(task, retryOptions)) as Promise<T>;
  }
}
