export const skipCommentTemplate = `
Hello there 👋,

Dr. GitHub has skipped the processing of your pull request \`{{branchName}}\` due to the following configuration settings:

### Default Configuration

If you have not configured the \`dr-github.json\`, the system defaults to the following configuration:

\`\`\`json
{
"branches": [], // No branches specified
"run": "branches"
}
\`\`\`

### Alternative Configuration

If you have defined a \`{{drGitHubConfigFileName}}\` file and are utilizing \`run: labels\`, please ensure that you add the \`{{drGitHubLabelName}}\` label to your pull request.

If you need further assistance, feel free to reach out!

Best regards,  
Dr. GitHub
`;
