import { z } from 'zod';

export const summaryObjectSchema = z.object({
  data: z.array(
    z.object({
      type: z
        .string()
        .describe(
          'The type of change made across the files, such as fix, refactor, feature, chore, test, documentation, etc.'
        ),
      description: z.string().describe('A summary description of the changes made for this type')
    })
  )
});
