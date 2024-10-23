import { Probot } from 'probot';
import { PrContext } from '~common/types';
import { appConfig } from '~configs';
import {
  calculateTpm,
  generateAiReport,
  generateMarkdown,
  getDrGitHubConfig,
  getDrGitHubLabels,
  getGitHubRepoVariable,
  getPullRequestFilesContent
} from '~helpers';

const githubEvents: PrContext[] = [
  'pull_request.opened',
  'pull_request.synchronize',
  'pull_request.reopened',
  'pull_request.labeled'
];

export default (app: Probot) => {
  try {
    app.on(githubEvents, async (context) => {
      const {
        data: { value: apiKey }
      } = await getGitHubRepoVariable(appConfig.drGitHubOpenAiApiKeyName, context);
      const labels = getDrGitHubLabels(context);
      const isDrGitHubLabel = labels.some((label) => {
        return label.name === 'dr-github';
      });

      if (!apiKey) {
        await context.octokit.issues.createComment({
          owner: context.payload.repository.owner.login,
          repo: context.payload.repository.name,
          issue_number: context.payload.pull_request.number,
          body: `Please set the \`${appConfig.drGitHubOpenAiApiKeyName}\` repository variable`!
        });
        return;
      }

      const drGitHubConfig = await getDrGitHubConfig(context);

      if (
        (drGitHubConfig.run === 'branches' &&
          drGitHubConfig.branches?.length &&
          !drGitHubConfig.branches?.some((branch) => {
            return new RegExp(branch).test(context.payload.pull_request.head.ref);
          })) ||
        (drGitHubConfig.run === 'labels' && !isDrGitHubLabel)
      ) {
        console.log('Branch not in config');

        await context.octokit.issues.createComment({
          owner: context.payload.repository.owner.login,
          repo: context.payload.repository.name,
          issue_number: context.payload.pull_request.number,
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
      const tpm = calculateTpm(fileContents);
      console.log(`Pull Request TPM: ${tpm}`);

      const report = await generateAiReport(
        fileContents,
        tpm,
        apiKey,
        drGitHubConfig.openAiModel,
        drGitHubConfig.conventions
      );
      const markdown = generateMarkdown(report);
      const prComment = context.issue({
        body: markdown
      });

      await context.octokit.issues.createComment(prComment);
    });
  } catch (err) {
    console.log(`Error: ${err}`);
  }
};
