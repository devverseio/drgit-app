import { z } from 'zod';
import { configSchema } from '~schemas';

export type Config = Required<z.infer<typeof configSchema>>;
