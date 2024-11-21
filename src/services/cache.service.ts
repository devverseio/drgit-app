import Redis from 'ioredis';
import { envs } from '~common/consts';
import { Severity } from '~common/enums';
import { CacheKey } from '~common/types';
import { SystemError } from '~errors';
import { systemLogger } from '~loggers';

export class CacheService<Key extends string = CacheKey> {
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

    this.client.on('connect', () => systemLogger.info('Redis connection established'));
    this.client.on('error', (error) =>
      systemLogger.error(new SystemError('Redis connection error', Severity.ERROR, error))
    );
  }

  public static getInstance(): CacheService {
    if (!CacheService.instance) {
      CacheService.instance = new CacheService();
    }

    return CacheService.instance;
  }

  async set<Value>(key: Key, value: Value, ttl: number): Promise<Value> {
    try {
      if (ttl <= 0) {
        throw new SystemError(`TTL must be positive, received: ${ttl}`, Severity.ERROR);
      }

      await this.client.set(key, JSON.stringify(value), 'EX', ttl);
    } catch (error) {
      systemLogger.error(new SystemError(`Failed to set cache for key: ${key}`, Severity.ERROR, error));
    }

    return value;
  }

  async exists(key: Key): Promise<boolean> {
    try {
      const exists = await this.client.exists(key);

      return exists === 1; // Returns 1 if the key exists, otherwise 0
    } catch (error) {
      systemLogger.error(new SystemError(`Failed to check if key exists: ${key}`, Severity.ERROR, error));

      return false;
    }
  }

  async get<Value>(key: Key): Promise<Value | null> {
    try {
      const value = await this.client.get(key);

      return value ? JSON.parse(value) : null;
    } catch (error) {
      systemLogger.error(new SystemError(`Failed to get cache for key: ${key}`, Severity.ERROR, error));

      return null;
    }
  }

  async delete(key: Key): Promise<void> {
    try {
      await this.client.del(key);
    } catch (error) {
      systemLogger.error(new SystemError(`Failed to delete cache for key: ${key}`, Severity.ERROR, error));
    }
  }

  async flush(): Promise<void> {
    try {
      await this.client.flushdb();
    } catch (error) {
      systemLogger.error(new SystemError('Failed to flush the cache', Severity.ERROR, error));
    }
  }

  async close(): Promise<void> {
    try {
      await this.client.quit();
    } catch (error) {
      systemLogger.error(new SystemError('Failed to close Redis connection', Severity.ERROR, error));
    }
  }
}
