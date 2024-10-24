import { Probot } from 'probot';
import { appConfig } from '~configs';
import {
  calculateTpm,
  generateAiReport,
  generateMarkdown,
  getDrGitHubConfig,
  getGitHubRepoVariable,
  getPullRequestFilesContent,
  getPullRequestLabels
} from '~helpers';

export default (app: Probot) => {
  try {
    app.on(
      [
        'pull_request.opened',
        'pull_request.synchronize',
        'pull_request.reopened',
        'pull_request.labeled'
      ],
      async (context) => {
        const {
          data: { value: apiKey }
        } = await getGitHubRepoVariable(appConfig.drGitHubOpenAiApiKeyName, context);

        if (!apiKey) {
          await context.octokit.issues.createComment({
            owner: context.payload.repository.owner.login,
            repo: context.payload.repository.name,
            issue_number: context.payload.pull_request.number,
            body: `Please set the \`${appConfig.drGitHubOpenAiApiKeyName}\` repository variable`!
          });
          return;
        }

        const labels = getPullRequestLabels(context);
        const drGitHubLabelExists = labels.some((label) => {
          return label.name === appConfig.drGitHubLabelName;
        });

        const drGitHubConfig = await getDrGitHubConfig(context);
        const shouldSkipOnBranches =
          drGitHubConfig.run === 'branches' &&
          !!drGitHubConfig.branches?.length &&
          !drGitHubConfig.branches?.some((branch) => {
            return new RegExp(branch).test(context.payload.pull_request.head.ref);
          });
        const shouldSkipOnLabels = drGitHubConfig.run === 'labels' && !drGitHubLabelExists;

        if (shouldSkipOnBranches || shouldSkipOnLabels) {
          await context.octokit.issues.createComment({
            owner: context.payload.repository.owner.login,
            repo: context.payload.repository.name,
            issue_number: context.payload.pull_request.number,
            // TODO Make a template file for hardcoded messages
            body: `
Hello there 👋,

Dr. GitHub has skipped the processing of your pull request \`${context.payload.pull_request.head.ref}\` due to the following configuration settings:

### Default Configuration
If you have not configured the \`dr-github.json\`, the system defaults to the following configuration:

\`\`\`json
{
  "branches": [], // No branches specified
  "run": "branches"
}
\`\`\`

### Alternative Configuration
If you have defined a \`dr-github.json\` file and are utilizing \`run: labels\`, please ensure that you add the \`dr-github\` label to your pull request.

If you need further assistance, feel free to reach out!

Best regards,  
Dr. GitHub
  `
          });

          return;
        }

        const fileContents = await getPullRequestFilesContent(context);

        if (fileContents.hasError) {
          throw new Error(fileContents.errorMessage);
        }

        const tpm = calculateTpm(fileContents.data);

        const report = await generateAiReport(
          fileContents.data,
          tpm,
          apiKey,
          drGitHubConfig.openAiModel,
          drGitHubConfig.conventions
        );

        if (report.hasError) {
          throw new Error(report.errorMessage);
        }

        const markdown = generateMarkdown(report.data);
        const prComment = context.issue({
          body: markdown
        });

        await context.octokit.issues.createComment(prComment);
      }
    );
  } catch (err: any) {
    // TODO Comment an error message
  }
};
