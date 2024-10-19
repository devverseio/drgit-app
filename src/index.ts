import { Probot } from 'probot';
import { appConfig } from '~configs';
import {
  calculateTpm,
  generateAiReport,
  generateMarkdown,
  getGitHubRepoVariable,
  getPullRequestFilesContent
} from '~helpers';

export default (app: Probot) => {
  try {
    app.on(
      [
        'pull_request.opened',
        'pull_request.synchronize',
        'pull_request.reopened'
      ],
      async (context) => {
        const {
          data: { value: apiKey }
        } = await getGitHubRepoVariable(appConfig.drGitHubOpenAiApiKeyName, context);
        const fileContents = await getPullRequestFilesContent(context);
        const tpm = calculateTpm(fileContents);
        console.log(`Pull Request TPM: ${tpm}`);

        const report = await generateAiReport(fileContents, tpm, apiKey);
        console.log(report);

        const markdown = generateMarkdown(report);
        const prComment = context.issue({
          body: markdown
        });

        await context.octokit.issues.createComment(prComment);
      }
    );
  } catch (err) {
    console.log(`Error: ${err}`);
  }
};
