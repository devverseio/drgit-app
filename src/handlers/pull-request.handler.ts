import { Context } from 'probot';
import { DrGitHubConfig, TemplateReplacement } from '~common/types';
import { appConfig } from '~configs';
import { generateAiReview, getDiffPositions, getPullRequestFilesContent, renderTemplate } from '~helpers';
import { CommentService, ConfigService } from '~services';
import { apiKeyMissingCommentTemplate, skipCommentTemplate } from '~templates';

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

      const diffPositions = await getDiffPositions(context);

      if (diffPositions.hasError) {
        throw new Error(diffPositions.errorMessage);
      }

      fileContents.data.map(async (file) => {
        const combinedDiff = diffPositions.data.find((diffFile) => {
          return diffFile?.path === file.name;
        })?.positions;

        if (combinedDiff) {
          combinedDiff.forEach(async (diff) => {
            const result = await generateAiReview(file.content, diff.content, apiKey, drGitHubConfig.openAiModel);
            this.commentService.createReview(context, result, file.name, diff.endingDiffPosition);
          });
        }
      });

      // TODO Commented for now

      // const report = await this.generateReport(fileContents.data, apiKey, drGitHubConfig);
      // if (report.hasError) {
      //   throw new Error(report.errorMessage);
      // }

      // const markdown = generateMarkdown(report.data);
      // await this.commentService.createComment(context, markdown);
    } catch (err: any) {
      this.handleError(err, context);
    }
  }

  private async createApiKeyMissingComment(context: Context): Promise<void> {
    const replacement: TemplateReplacement = { apiKeyName: appConfig.openAi.apiKeyName };

    await this.commentService.createComment(context, renderTemplate(apiKeyMissingCommentTemplate, replacement));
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

  // private generateReport(data: FileItem[], apiKey: string, drGitHubConfig: DrGitHubConfig) {
  //   const tpm = calculateTpm(data);

  //   return generateAiReport(data, tpm, apiKey, drGitHubConfig.openAiModel, drGitHubConfig.conventions);
  // }

  private makeSkipComment(context: Context<'pull_request'>): string {
    const replacement: TemplateReplacement = {
      branchName: context.payload.pull_request.head.ref,
      drGitHubConfigFileName: appConfig.github.configFileName,
      drGitHubLabelName: appConfig.github.labelName
    };

    return renderTemplate(skipCommentTemplate, replacement);
  }

  private handleError(err: Error, context: Context): void {
    // Logging or error handling logic, e.g., notify admin or log to a service
    console.error('Error processing pull request:', err.message);
  }
}
