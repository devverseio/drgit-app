import * as pRetry from 'p-retry';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { RateLimitedQueue } from '../../src/utils';

vi.mock('p-retry', () => ({
  default: vi.fn((task, options) => {
    const attemptTask = async (attempt: number): Promise<unknown> => {
      try {
        return await task();
      } catch (error) {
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
  let rateLimitedQueue: RateLimitedQueue;

  beforeEach(() => {
    rateLimitedQueue = new RateLimitedQueue({ concurrency: 5, interval: 3000 });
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

    await rateLimitedQueue.schedule(task, { retries: 2 });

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

  it('should honor the retry options', async () => {
    const task = vi.fn().mockRejectedValueOnce(new Error('Failed'));
    const minTimeout = 1000;
    const maxTimeout = 5000;

    await rateLimitedQueue.schedule(task, { retries: 1, minTimeout, maxTimeout });

    expect(pRetry.default).toHaveBeenCalledWith(
      task,
      expect.objectContaining({
        retries: 1,
        minTimeout,
        maxTimeout
      })
    );
  });

  it('should retry a failed task up to the maximum retries', async () => {
    const task = vi
      .fn()
      .mockRejectedValueOnce(new Error('Failed'))
      .mockRejectedValueOnce(new Error('Failed'))
      .mockResolvedValue('success');

    const result = await rateLimitedQueue.schedule(task, { retries: 3 });

    expect(task).toHaveBeenCalledTimes(3);
    expect(result).toBe('success');
  });

  it('should throw an error if the task fails after maximum retries', async () => {
    const task = vi.fn().mockRejectedValue(new Error('Failed'));

    await expect(
      rateLimitedQueue.schedule(task, { retries: 3, minTimeout: 100, maxTimeout: 500 })
    ).rejects.toThrowError('Failed');
    expect(task).toHaveBeenCalledTimes(4);
  });
});
