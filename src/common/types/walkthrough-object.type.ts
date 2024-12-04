import { z } from 'zod';
import { walkthroughObjectSchema } from '~schemas';

export type WalkthroughObject = z.infer<typeof walkthroughObjectSchema>;
