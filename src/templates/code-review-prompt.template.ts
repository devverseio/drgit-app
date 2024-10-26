export const codeReviewPromptTemplate = `Code context: {{content}}. Diff to review: {{diff}}. Analyze the diff and suggest precise improvements, if any, using this markdown format for code changes:
\`\`\`diff
+ addition
- removal
\`\`\`
Indicate only necessary changes with clear guidance on what to add and remove.`;
