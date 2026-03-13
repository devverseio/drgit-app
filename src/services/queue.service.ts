import pQueue from 'p-queue';
import pRetry, { Options as pRetryOption } from 'p-retry';

type TaskFunction<T> = () => Promise<T>;
type PQueueOptions = ConstructorParameters<typeof pQueue>[0];

export class QueueService {
  private static instance: QueueService;
  private queue: pQueue;
  private defaultRetryOptions: pRetryOption;

  private constructor(queueOptions: PQueueOptions, retryOptions: pRetryOption) {
    this.queue = new pQueue(queueOptions);
    this.defaultRetryOptions = retryOptions;
  }

  public static getInstance(
    queueOptions: PQueueOptions = { concurrency: 5, interval: 3000 },
    retryOptions: pRetryOption = { minTimeout: 1000, maxTimeout: 5000, retries: 3, factor: 2 }
  ): QueueService {
    if (!QueueService.instance) {
      QueueService.instance = new QueueService(queueOptions, retryOptions);
    }
    return QueueService.instance;
  }

  public schedule<T>(task: TaskFunction<T>): Promise<T> {
    return this.queue.add(() => pRetry(task, this.defaultRetryOptions)) as Promise<T>;
  }
}
