import { cacheConfig } from '~configs';

type InferConfigValues<T> = T extends Record<string, infer U> ? U : never;

export type CacheKey = InferConfigValues<typeof cacheConfig.key>;
