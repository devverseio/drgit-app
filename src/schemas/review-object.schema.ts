import { z } from 'zod';

export const reviewObjectSchema = z.object({
  shouldReview: z.boolean().describe('Whether the review should be done or not'),
  review: z.string().describe('The review generated if shouldReview is true'),
  commitableSuggestion: z.string()
    .describe(`The commitable suggestion generated if shouldReview is true. Make sure to use suggestion block like this:
                \`\`\`suggestion
                <...>
                <...>
                <...>
                <...>
                \`\`\`
              `)
});
