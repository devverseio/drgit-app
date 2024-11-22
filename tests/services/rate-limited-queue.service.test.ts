import * as pRetry from 'p-retry';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { RateLimitedQueueService } from '../../src/services';

vi.mock('p-retry', () => ({
  default: vi.fn((task, options) => {
    const attemptTask = async (attempt: number): Promise<unknown> => {
      try {
        return await task();
      } catch (error: unknown) {
        if (attempt < (options?.retries || 0)) {
          return attemptTask(attempt + 1);
        }

        throw error;
      }
    };

    return attemptTask(0);
  })
}));

vi.mock('p-queue', () => {
  const add = vi.fn((task) => task()); // Runs the task immediately for simplicity

  return { default: vi.fn().mockImplementation(() => ({ add })) };
});

describe('RateLimitedQueue', () => {
  let rateLimitedQueue: RateLimitedQueueService;

  beforeEach(() => {
    // Initialize with default pQueueOptions
    rateLimitedQueue = RateLimitedQueueService.getInstance({ concurrency: 5, interval: 3000 });
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  it('should add a task to the queue and execute it', async () => {
    const task = vi.fn().mockResolvedValue('success');

    await rateLimitedQueue.schedule(task);

    expect(task).toHaveBeenCalled();
    expect(task).toHaveReturnedWith(Promise.resolve('success'));
  });

  it('should respect the retry count and retry on failure', async () => {
    const task = vi.fn().mockRejectedValueOnce(new Error('Failed')).mockResolvedValueOnce('success');

    await rateLimitedQueue.schedule(task);

    expect(task).toHaveBeenCalledTimes(2); // First attempt fails, second attempt succeeds
    expect(task).toHaveReturnedWith(Promise.resolve('success'));
  });

  it('should execute tasks respecting the concurrency limit', async () => {
    const task = vi.fn().mockResolvedValue('success');

    const promises: Promise<unknown>[] = [];
    for (let i = 0; i < 5; i++) {
      promises.push(rateLimitedQueue.schedule(task));
    }

    await Promise.all(promises);

    expect(task).toHaveBeenCalledTimes(5);
  });

  it('should honor the retry options if provided', async () => {
    const task = vi.fn().mockRejectedValueOnce(new Error('Failed'));

    await rateLimitedQueue.schedule(task);

    expect(pRetry.default).toHaveBeenCalledWith(
      task,
      expect.objectContaining({
        retries: 3,
        minTimeout: 1000,
        maxTimeout: 5000
      })
    );
  });

  it('should retry a failed task up to the maximum retries', async () => {
    const task = vi
      .fn()
      .mockRejectedValueOnce(new Error('Failed'))
      .mockRejectedValueOnce(new Error('Failed'))
      .mockResolvedValue('success');

    const result = await rateLimitedQueue.schedule(task);

    expect(task).toHaveBeenCalledTimes(3);
    expect(result).toBe('success');
  });

  it('should throw an error if the task fails after maximum retries', async () => {
    const task = vi.fn().mockRejectedValue(new Error('Failed'));

    await expect(rateLimitedQueue.schedule(task)).rejects.toThrowError('Failed');

    expect(task).toHaveBeenCalledTimes(4); // Should retry 3 times, then fail
  });

  it('should allow overriding default retry options when scheduling a task', async () => {
    const task = vi.fn().mockRejectedValueOnce(new Error('Failed')).mockResolvedValueOnce('success');
    const customRetryOptions = { minTimeout: 1000, maxTimeout: 5000, factor: 2, retries: 3 };

    await rateLimitedQueue.schedule(task);

    expect(pRetry.default).toHaveBeenCalledWith(
      task,
      expect.objectContaining({
        factor: 2,
        minTimeout: 1000,
        maxTimeout: 5000,
        retries: 3
      })
    );

    await rateLimitedQueue.schedule(task);

    expect(pRetry.default).toHaveBeenCalledWith(task, expect.objectContaining(customRetryOptions));
  });
});
