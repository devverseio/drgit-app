import { OpenAIProvider } from '@ai-sdk/openai';
import { generateText } from 'ai';
import { Context } from 'probot';
import {
  CombinedLineGroup,
  DiffLine,
  DiffPosition,
  DrGitHubConfig,
  OpenAiModel,
  TemplateReplacement
} from '~common/types';
import { appConfig } from '~configs';
import { DiffError, GenerateReportError } from '~errors';
import { calculateContentTokens, getPullRequestFilesContent } from '~helpers';
import { CommentService, ConfigService, OpenAiService, TemplateService } from '~services';
import {
  apiKeyMissingCommentTemplate,
  codeReviewPromptTemplate,
  codeReviewSystemTemplate,
  errorOccurredCommentTemplate,
  richErrorOccurredCommentTemplate,
  skipCommentTemplate
} from '~templates';

export class CodeReviewHandler {
  constructor(
    private commentService: CommentService,
    private configService: ConfigService,
    private templateService: TemplateService,
    private openAiService: OpenAiService
  ) {}

  async handle(context: Context): Promise<void> {
    try {
      const [apiKey, drGitHubConfig] = await Promise.all([
        this.configService.getApiKey(context),
        this.configService.getConfig(context)]);

      if (!apiKey) {
        return this.createApiKeyMissingComment(context);
      }

      if (this.shouldSkipProcessing(drGitHubConfig, context)) {
        return this.commentService.createComment(context, this.makeSkipComment(context));
      }

      const fileContents = await getPullRequestFilesContent(context);
      const diffPositions = await this.getDiffPositions(context);
      const openAiProvider = this.openAiService.createProvider(apiKey);

      fileContents.map(async (file) => {
        const combinedDiff = diffPositions.find((diffFile) => {
          return diffFile?.path === file.name;
        })?.positions;

        if (combinedDiff) {
          combinedDiff.forEach(async (diff) => {
            const result = await this.generateReport(
              file.content,
              diff.content,
              drGitHubConfig.openAiModel,
              openAiProvider
            );
            this.commentService.createReview(context, result, file.name, diff.endDiffPosition);
          });
        }
      });
    } catch (error) {
      this.handleError(error, context);
    }
  }

  private async getDiffPositions(context: Context<'pull_request'>): Promise<DiffPosition[]> {
    const { owner, repo } = context.repo();
    const pullRequestNumber = context.payload.pull_request.number;

    try {
      const files = await context.octokit.pulls.listFiles({
        owner,
        repo,
        pull_number: pullRequestNumber
      });

      const diffPositions = files.data
        .flatMap((file) => {
          if (!file.patch) {
            return [];
          }

          const positions = file.patch.split('\n').flatMap<DiffLine>((line, index) => {
            if (line.startsWith('+') && !line.startsWith('+++')) {
              return {
                path: file.filename,
                line: index + 1,
                content: line.slice(1)
              };
            }

            return [];
          });

          const combinedPositions = this.combineConsecutiveLines(positions);

          return {
            path: file.filename,
            positions: combinedPositions
          };
        })
        .filter(Boolean);

      return diffPositions;
    } catch {
      throw new DiffError('Error fetching diff positions');
    }
  }

  private combineConsecutiveLines(data: DiffLine[]): CombinedLineGroup[] {
    if (!data.length) {
      return [];
    }

    let result: CombinedLineGroup[] = [];
    let combinedLineGroup: CombinedLineGroup = {
      startDiffPosition: data[0].line,
      endDiffPosition: data[0].line,
      content: ''
    };

    for (let index = 0; index < data.length; index++) {
      const currentLine = data[index];

      // Initialize the content of the first line with a code block
      if (index === 0) {
        combinedLineGroup.content += `\`\`\`\`\ndiff\n`;
      }

      if (index > 0) {
        const prevLine = data[index - 1];

        if (currentLine.line === prevLine.line + 1) {
          combinedLineGroup.endDiffPosition = currentLine.line;
          combinedLineGroup.content += `\n${currentLine.content}`;
        } else {
          // Close the previous code block
          combinedLineGroup.content += '\n```\n';
          result.push(combinedLineGroup);

          // Start a new group
          combinedLineGroup = {
            startDiffPosition: currentLine.line,
            endDiffPosition: currentLine.line,
            content: ''
          };

          // Start a new code block for the new line
          combinedLineGroup.content += `\`\`\`diff\n${currentLine.content}`;
        }
      } else {
        // If it's the first line, add its content directly
        combinedLineGroup.content += currentLine.content;
      }
    }

    // Close the last code block and push the final group
    combinedLineGroup.content += `\\n\`\`\\n`;

    result.push(combinedLineGroup);

    return result;
  }

  private async createApiKeyMissingComment(context: Context): Promise<void> {
    const replacement: TemplateReplacement = { apiKeyName: appConfig.openAi.apiKeyName };

    await this.commentService.createComment(
      context,
      this.templateService.render(apiKeyMissingCommentTemplate, replacement)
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

  private makeSkipComment(context: Context<'pull_request'>): string {
    const replacement: TemplateReplacement = {
      branchName: context.payload.pull_request.head.ref,
      drGitHubConfigFileName: appConfig.github.configFileName,
      drGitHubLabelName: appConfig.github.labelName
    };

    return this.templateService.render(skipCommentTemplate, replacement);
  }

  private async generateReport(
    content: string,
    diff: string,
    model: OpenAiModel,
    openAiProvider: OpenAIProvider,
    conventions?: string
  ): Promise<string> {
    const contentTokens = calculateContentTokens(content + ' ' + this.cleanDiffString(diff), model);
    const replacement: TemplateReplacement = { content, diff: this.cleanDiffString(diff) };
    const prompt = this.templateService.render(codeReviewPromptTemplate, replacement);
    const system = this.templateService.render(codeReviewSystemTemplate);

    try {
      const result = await generateText({
        model: openAiProvider(model),
        topP: appConfig.openAi.topP,
        system,
        prompt: prompt
      });

      return result.text;
    } catch (error: any) {
      throw new GenerateReportError(
        `An error occurred while generating the review: ${error.message} and token length: ${contentTokens}`
      );
    }
  }

  private cleanDiffString(input: string): string {
    return input.replace(/^'|\+$/g, '').trim();
  }

  private async handleError(error: unknown, context: Context): Promise<void> {
    if (error instanceof Error) {
      const { message, name, stack } = error;
      const errorCode = (error as any).code || 'N/A';
      const replacement: TemplateReplacement = { name, message, errorCode, stack: stack || 'No stack trace available' };

      await this.commentService.createComment(
        context,
        this.templateService.render(richErrorOccurredCommentTemplate, replacement)
      );
    } else {
      await this.commentService.createComment(context, this.templateService.render(errorOccurredCommentTemplate));
    }
  }
}
