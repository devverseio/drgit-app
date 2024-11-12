import { DeepRequired } from 'ts-essentials';
import { z } from 'zod';
import { configSchema } from '~schemas';

export type Config = DeepRequired<z.infer<typeof configSchema>>;
