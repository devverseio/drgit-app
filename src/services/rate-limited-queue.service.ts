import pQueue, { Options, QueueAddOptions } from 'p-queue';
import PriorityQueue from 'p-queue/dist/priority-queue';
import pRetry, { Options as pRetryOption } from 'p-retry';

export class RateLimitedQueueService {
  private static instance: RateLimitedQueueService;
  private queue: pQueue;
  private defaultRetryOptions: pRetryOption;

  private constructor(
    pQueueOptions: Options<PriorityQueue, QueueAddOptions> = { concurrency: 5, interval: 3000 },
    retryOptions: pRetryOption = { minTimeout: 1000, maxTimeout: 5000, retries: 3, factor: 2 }
  ) {
    this.queue = new pQueue(pQueueOptions);
    this.defaultRetryOptions = retryOptions;
  }

  public static getInstance(
    pQueueOptions?: Options<PriorityQueue, QueueAddOptions>,
    retryOptions?: pRetryOption
  ): RateLimitedQueueService {
    if (!RateLimitedQueueService.instance) {
      RateLimitedQueueService.instance = new RateLimitedQueueService(pQueueOptions, retryOptions);
    }
    return RateLimitedQueueService.instance;
  }

  async schedule<T>(task: () => Promise<T>): Promise<T> {
    return this.queue.add(() => pRetry(task, this.defaultRetryOptions)) as Promise<T>;
  }
}
