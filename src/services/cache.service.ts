import Redis from 'ioredis';
import { envs } from '~common/consts';
import { Severity } from '~common/enums';
import { CacheKey } from '~common/types';
import { SystemError } from '~errors';
import { systemLogger } from '~loggers';

type WrapErrorCallback<T> = () => Promise<T>;

enum RedisCommandResult {
  OK = 'OK'
}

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
        retryStrategy: (attempts: number): number => {
          const delay = Math.min(attempts * 100, 2000);

          systemLogger.warn(`Redis reconnect attempt #${attempts}, retrying in ${delay}ms`);

          return delay;
        }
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

  private async wrapError<T>(operation: string, key: Key | undefined, callback: WrapErrorCallback<T>): Promise<T> {
    try {
      return await callback();
    } catch (error) {
      const context = key ? ` for key: ${key}` : '';
      const message = `Failed to ${operation}${context}`;

      systemLogger.error(new SystemError(message, Severity.ERROR, error));

      throw new SystemError(message, Severity.ERROR, error);
    }
  }

  async set<Value>(key: Key, value: Value, ttl: number): Promise<Value> {
    if (ttl <= 0) {
      throw new SystemError(`Invalid TTL: ${ttl}. Must be a positive number.`, Severity.ERROR);
    }

    return this.wrapError('set cache', key, async () => {
      await this.client.set(key, JSON.stringify(value), 'EX', ttl);

      return value;
    });
  }

  async exists(key: Key): Promise<boolean> {
    const result = await this.wrapError('check existence', key, () => this.client.exists(key));

    return result === 1; // Returns 1 if the key exists, otherwise 0
  }

  async get<Value>(key: Key): Promise<Value | null> {
    return this.wrapError('get cache', key, async () => {
      const value = await this.client.get(key);

      return value ? (JSON.parse(value) as Value) : null;
    });
  }

  async delete(key: Key): Promise<boolean> {
    return this.wrapError('delete cache', key, async () => {
      const result = await this.client.del(key);

      return result === 1; // Returns 1 if the key exists, otherwise 0
    });
  }

  async flush(): Promise<boolean> {
    return this.wrapError('flush cache', undefined, async () => {
      const result = await this.client.flushdb();

      return result === RedisCommandResult.OK;
    });
  }

  async flushByPattern(pattern: string): Promise<number> {
    return this.wrapError('flush cache by pattern', undefined, async () => {
      const keys = await this.client.keys(pattern);

      if (keys.length === 0) {
        return 0;
      }

      return this.client.del(...keys);
    });
  }

  async close(): Promise<boolean> {
    return this.wrapError('close connection', undefined, async () => {
      const result = await this.client.quit();

      return result === RedisCommandResult.OK;
    });
  }
}
