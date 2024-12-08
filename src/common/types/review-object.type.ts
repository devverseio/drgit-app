import { z } from 'zod';
import { reviewObjectSchema } from '~schemas';

export type ReviewObject = z.infer<typeof reviewObjectSchema>;
