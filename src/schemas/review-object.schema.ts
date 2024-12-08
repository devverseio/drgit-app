import { z } from 'zod';

export const reviewObjectSchema = z.object({
  shouldReview: z.boolean().describe('Indicates whether a review is required.'),
  review: z
    .string()
    .describe(
      'The review text, provided if `shouldReview` is true. do not write any suggestions in the review text. Make sure that response is in proper markdown and use bullet points for each point. Use the instructions if given.'
    ),
  commitableSuggestion: z.string().describe(
    `A commitable suggestion provided if \`shouldReview\` is true. Format the suggestion using a block like:
    \`\`\`suggestion
    <Your suggested changes>
    \`\`\`
    `
  )
});
