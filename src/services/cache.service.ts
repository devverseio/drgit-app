import Redis from 'ioredis';
import { envs } from '~common/consts';
import { Severity } from '~common/enums';
import { InternalError } from '~errors';
import { isError } from '~helpers';
import { appLogger } from '~loggers';

export class CacheService {
  private static instance: CacheService;
  private readonly client: Redis;

  private constructor(client?: Redis) {
    this.client =
      client ||
      new Redis({
        host: envs.redis.host,
        port: envs.redis.port,
        password: envs.redis.password,
        db: envs.redis.db,
        maxRetriesPerRequest: 10,
        connectTimeout: 10000, // 10 seconds
        retryStrategy: (attempts: number): number => Math.min(attempts * 100, 2000) // Exponential backoff
      });

    this.client.on('connect', () => appLogger.info('Redis connection established'));
    this.client.on('error', (error) =>
      appLogger.error(new InternalError('Redis connection error', Severity.ERROR, error))
    );
  }

  public static getInstance(): CacheService {
    if (!CacheService.instance) {
      CacheService.instance = new CacheService();
    }

    return CacheService.instance;
  }

  async set<Value>(key: string, value: Value, ttl: number): Promise<void> {
    try {
      if (ttl <= 0) {
        throw new InternalError(`TTL must be positive, received: ${ttl}`, Severity.ERROR);
      }

      await this.client.set(key, JSON.stringify(value), 'EX', ttl);
    } catch (error: unknown) {
      appLogger.error(
        new InternalError(`Failed to set cache for key: ${key}`, Severity.ERROR, isError(error) ? error : undefined)
      );
    }
  }

  async exists(key: string): Promise<boolean> {
    try {
      const exists = await this.client.exists(key);

      return exists === 1; // Returns 1 if the key exists, otherwise 0
    } catch (error: unknown) {
      appLogger.error(
        new InternalError(`Failed to check if key exists: ${key}`, Severity.ERROR, isError(error) ? error : undefined)
      );

      return false;
    }
  }

  async get<Value>(key: string): Promise<Value | null> {
    try {
      const value = await this.client.get(key);

      return value ? JSON.parse(value) : null;
    } catch (error: unknown) {
      appLogger.error(
        new InternalError(`Failed to get cache for key: ${key}`, Severity.ERROR, isError(error) ? error : undefined)
      );

      return null;
    }
  }

  async delete(key: string): Promise<void> {
    try {
      await this.client.del(key);
    } catch (error: unknown) {
      appLogger.error(
        new InternalError(`Failed to delete cache for key: ${key}`, Severity.ERROR, isError(error) ? error : undefined)
      );
    }
  }

  async flush(): Promise<void> {
    try {
      await this.client.flushdb();
    } catch (error: unknown) {
      appLogger.error(
        new InternalError('Failed to flush the cache', Severity.ERROR, isError(error) ? error : undefined)
      );
    }
  }

  async close(): Promise<void> {
    try {
      await this.client.quit();
    } catch (error: unknown) {
      appLogger.error(
        new InternalError('Failed to close Redis connection', Severity.ERROR, isError(error) ? error : undefined)
      );
    }
  }
}
