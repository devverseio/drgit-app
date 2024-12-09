import { z } from 'zod';

export const reviewObjectSchema = z.object({
  shouldReview: z
    .boolean()
    .describe(
      'Indicates whether a review is required. If true, the AI should analyze the provided diff context and generate appropriate responses.'
    ),
  review: z
    .string()
    .describe(
      'The review text provided if `shouldReview` is true. This should highlight observations, issues, or improvements in the code without suggesting specific code changes. Use proper markdown and bullet points for clarity.'
    ),
  commitableSuggestion: z.string().describe(
    `A commit-ready suggestion provided if \`shouldReview\` is true and an actionable fix is identified. The suggestion must:
      - Exclude diff markers (e.g., \`+\` or \`-\` characters).
      - Directly reflect the updated code in its applicable format.
      - Present the suggestion in a code block using the following format:
        \`\`\`suggestion
        <Updated code here>
        \`\`\`
      - If no changes are required, this field should be left empty.
      - Ensure the suggestion maintains backward compatibility and avoids introducing breaking changes.`
  )
});
