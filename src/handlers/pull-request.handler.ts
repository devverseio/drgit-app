import { Context } from 'probot';
import { DrGitHubConfig, FileItem } from '~common/types';
import { appConfig } from '~configs';
import { calculateTpm, generateAiReport, generateMarkdown, getPullRequestFilesContent } from '~helpers';
import { CommentService, ConfigService } from '~services';

export class PullRequestHandler {
  constructor(
    private commentService: CommentService,
    private configService: ConfigService
  ) {}

  async handle(context: Context) {
    try {
      const [apiKey, drGitHubConfig] = await Promise.all([
        this.configService.getApiKey(context),
        this.configService.getConfig(context)]);

      if (!apiKey) {
        return this.createApiKeyMissingComment(context);
      }

      if (this.shouldSkipProcessing(drGitHubConfig, context)) {
        // TODO Skip creating a comment if the branch is skipped, it's not required
        return this.commentService.createComment(context, this.makeSkipComment(context));
      }

      const fileContents = await getPullRequestFilesContent(context);
      if (fileContents.hasError) {
        throw new Error(fileContents.errorMessage);
      }

      const report = await this.generateReport(fileContents.data, apiKey, drGitHubConfig);
      if (report.hasError) {
        throw new Error(report.errorMessage);
      }

      const markdown = generateMarkdown(report.data);
      await this.commentService.createComment(context, markdown);
    } catch (err: any) {
      this.handleError(err, context);
    }
  }

  private async createApiKeyMissingComment(context: Context): Promise<void> {
    await this.commentService.createComment(
      context,
      `##### ❌ Process has skipped

Please follow the instructions to set the \`${appConfig.openAi.apiKeyName}\` environment variable in your repository.`
    );
  }

  private shouldSkipProcessing(drGitHubConfig: DrGitHubConfig, context: Context<'pull_request'>): boolean {
    const { labels } = context.payload.pull_request;
    const drGitHubLabelExists = labels.some((label) => {
      return label.name === appConfig.github.labelName;
    });

    const isBranchSkipping = this.shouldSkipOnBranches(drGitHubConfig, context);
    const isLabelSkipping = drGitHubConfig.run === 'labels' && !drGitHubLabelExists;

    return isBranchSkipping || isLabelSkipping;
  }

  private shouldSkipOnBranches(drGitHubConfig: DrGitHubConfig, context: Context<'pull_request'>): boolean {
    return (
      drGitHubConfig.run === 'branches' &&
      !!drGitHubConfig.branches?.length &&
      !drGitHubConfig.branches.some((branch) => {
        return new RegExp(branch).test(context.payload.pull_request.head.ref);
      })
    );
  }

  private generateReport(data: FileItem[], apiKey: string, drGitHubConfig: DrGitHubConfig) {
    const tpm = calculateTpm(data);

    return generateAiReport(data, tpm, apiKey, drGitHubConfig.openAiModel, drGitHubConfig.conventions);
  }

  private makeSkipComment(context: Context<'pull_request'>): string {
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

  private handleError(err: Error, context: Context): void {
    // Logging or error handling logic, e.g., notify admin or log to a service
    console.error('Error processing pull request:', err.message);
  }
}
