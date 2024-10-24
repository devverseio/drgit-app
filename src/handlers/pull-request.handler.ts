import { Label } from '@octokit/webhooks-types';
import { Context } from 'probot';
import { DrGitHubConfig } from '~common/types';
import { appConfig } from '~configs';
import {
  calculateTpm,
  generateAiReport,
  generateMarkdown,
  getPullRequestFilesContent,
  getPullRequestLabels
} from '~helpers';
import { CommentService, ConfigService } from '~services';

export class PullRequestHandler {
  constructor(
    private commentService: CommentService,
    private configService: ConfigService
  ) {}

  async handle(context: Context) {
    try {
      const apiKey = await this.configService.getApiKey(context);
      if (!apiKey) {
        await this.commentService.createComment(
          context,
          `Please set the \`${appConfig.drGitHubOpenAiApiKeyName}\` repository variable`
        );
        return;
      }

      const labels = getPullRequestLabels(context);
      const drGitHubConfig = await this.configService.getDrGitHubConfig(context);
      const shouldSkip = this.shouldSkipProcessing(drGitHubConfig, labels, context);
      if (shouldSkip) {
        await this.commentService.createComment(context, this.getSkipComment(context));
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
      await this.commentService.createComment(context, markdown);
    } catch (err: any) {
      // TODO: Handle error, potentially log it or notify users
    }
  }

  private shouldSkipProcessing(
    drGitHubConfig: DrGitHubConfig,
    labels: Label[],
    context: Context<'pull_request'>
  ): boolean {
    const drGitHubLabelExists = labels.some((label) => {
      return label.name === appConfig.drGitHubLabelName;
    });
    const shouldSkipOnBranches =
      drGitHubConfig.run === 'branches' &&
      !!drGitHubConfig.branches?.length &&
      !drGitHubConfig.branches.some((branch) => {
        return new RegExp(branch).test(context.payload.pull_request.head.ref);
      });
    const shouldSkipOnLabels = drGitHubConfig.run === 'labels' && !drGitHubLabelExists;

    return shouldSkipOnBranches || shouldSkipOnLabels;
  }

  private getSkipComment(context: Context<'pull_request'>): string {
    return `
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
    `;
  }
}
