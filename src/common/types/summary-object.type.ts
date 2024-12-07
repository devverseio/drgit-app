import { z } from 'zod';
import { summaryObjectSchema } from '~schemas';

export type SummaryObject = z.infer<typeof summaryObjectSchema>;
