import { z } from 'zod';

export const walkthroughObjectSchema = z.object({
  description: z.string().describe('A detailed walkthrough summarizing the changes and their impact across the files.'),
  changes: z.array(
    z.object({
      filename: z.string().describe('The name of the file that was changed, e.g., main.js, user.controller.js'),
      change: z
        .string()
        .describe(
          "A description of the changes made in the file, e.g., 'added a new function to handle user authentication'."
        )
    })
  )
});
