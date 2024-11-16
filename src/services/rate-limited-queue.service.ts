import pQueue, { Options, QueueAddOptions } from 'p-queue';
import PriorityQueue from 'p-queue/dist/priority-queue';
import pRetry, { Options as pRetryOption } from 'p-retry';

export class RateLimitedQueueService {
  private static instance: RateLimitedQueueService;
  private queue: pQueue;
  private defaultRetryOptions: pRetryOption;

  private constructor(queueOptions: Options<PriorityQueue, QueueAddOptions>, retryOptions: pRetryOption) {
    this.queue = new pQueue(queueOptions);
    this.defaultRetryOptions = retryOptions;
  }

  public static getInstance(
    queueOptions: Options<PriorityQueue, QueueAddOptions> = { concurrency: 5, interval: 3000 },
    retryOptions: pRetryOption = { minTimeout: 1000, maxTimeout: 5000, retries: 3, factor: 2 }
  ): RateLimitedQueueService {
    if (!RateLimitedQueueService.instance) {
      RateLimitedQueueService.instance = new RateLimitedQueueService(queueOptions, retryOptions);
    }
    return RateLimitedQueueService.instance;
  }

  public schedule<T>(task: () => Promise<T>): Promise<T> {
    return this.queue.add(() => pRetry(task, this.defaultRetryOptions)) as Promise<T>;
  }
}
