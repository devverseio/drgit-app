import { Context } from 'probot';
import { DrGitHubConfig, FileItem, Report } from '~common/types';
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
      const [apiKey, drGitHubConfig] = await Promise.all([
        this.configService.getApiKey(context),
        this.configService.getDrGitHubConfig(context)]);

      if (!apiKey) {
        return this.createApiKeyMissingComment(context);
      }

      if (this.shouldSkipProcessing(drGitHubConfig, context)) {
        return this.commentService.createComment(context, this.getSkipComment(context));
      }

      const fileContents = await this.fetchPullRequestFiles(context);
      if (fileContents.hasError) {
        throw new Error(fileContents.errorMessage);
      }

      const report = await this.generateReport(fileContents.data, apiKey, drGitHubConfig);
      if (report.hasError) {
        throw new Error(report.errorMessage);
      }

      const markdown = this.generateMarkdown(report.data);
      await this.commentService.createComment(context, markdown);
    } catch (err: any) {
      this.handleError(err, context);
    }
  }

  private async createApiKeyMissingComment(context: Context): Promise<void> {
    await this.commentService.createComment(
      context,
      `Please set the \`${appConfig.openAi.apiKeyName}\` repository variable`
    );
  }

  private shouldSkipProcessing(drGitHubConfig: DrGitHubConfig, context: Context<'pull_request'>): boolean {
    const labels = getPullRequestLabels(context);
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

  private fetchPullRequestFiles(context: Context) {
    return getPullRequestFilesContent(context);
  }

  private generateReport(data: FileItem[], apiKey: string, drGitHubConfig: DrGitHubConfig) {
    const tpm = calculateTpm(data);

    return generateAiReport(data, tpm, apiKey, drGitHubConfig.openAiModel, drGitHubConfig.conventions);
  }

  private generateMarkdown(reportData: Report[]): string {
    return generateMarkdown(reportData);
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

  private handleError(err: Error, context: Context): void {
    // Logging or error handling logic, e.g., notify admin or log to a service
    console.error('Error processing pull request:', err.message);
  }
}
