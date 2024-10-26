import { createOpenAI } from '@ai-sdk/openai';
import { generateText } from 'ai';
import Handlebars from 'handlebars';
import { Context } from 'probot';
import { InternalErrorCode } from '~common/enums';
import {
  CombinedLineGroup,
  DiffLine,
  DiffPosition,
  DrGitHubConfig,
  OpenAiModel,
  ReturnData,
  TemplateReplacement
} from '~common/types';
import { appConfig } from '~configs';
import { getPullRequestFilesContent, handleReturnData, handleReturnError } from '~helpers';
import { CommentService, ConfigService } from '~services';
import { apiKeyMissingCommentTemplate, skipCommentTemplate } from '~templates';

export class CodeReviewHandler {
  constructor(
    private commentService: CommentService,
    private configService: ConfigService
  ) {}

  async handle(context: Context) {
    try {
      const [apiKey, drGitHubConfig] = await Promise.all([
        this.configService.getApiKey(context),
        this.configService.getConfig(context)]);

      if (drGitHubConfig.hasError) {
        throw new Error(drGitHubConfig.errorMessage);
      }

      if (!apiKey) {
        return this.createApiKeyMissingComment(context);
      }

      if (this.shouldSkipProcessing(drGitHubConfig.data, context)) {
        // TODO Skip creating a comment if the branch is skipped, it's not required
        return this.commentService.createComment(context, this.makeSkipComment(context));
      }

      const fileContents = await getPullRequestFilesContent(context);
      if (fileContents.hasError) {
        throw new Error(fileContents.errorMessage);
      }

      const diffPositions = await this.getDiffPositions(context);

      if (diffPositions.hasError) {
        throw new Error(diffPositions.errorMessage);
      }

      fileContents.data.map(async (file) => {
        const combinedDiff = diffPositions.data.find((diffFile) => {
          return diffFile?.path === file.name;
        })?.positions;

        if (combinedDiff) {
          combinedDiff.forEach(async (diff) => {
            const result = await this.generateAiReview(
              file.content,
              diff.content,
              apiKey,
              drGitHubConfig.data.openAiModel
            );
            this.commentService.createReview(context, result, file.name, diff.endDiffPosition);
          });
        }
      });
    } catch (err: any) {
      this.handleError(err, context);
    }
  }

  private async getDiffPositions(context: Context<'pull_request'>): Promise<ReturnData<DiffPosition[]>> {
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

          const lines = file.patch.split('\n');
          const positions: { path: string; line: number; content: string }[] = [];

          lines.forEach((line, index) => {
            if (line.startsWith('+') && !line.startsWith('+++')) {
              positions.push({
                path: file.filename,
                line: index + 1,
                content: line.slice(1)
              });
            }
          });

          const combinedPositions = this.combineConsecutiveLines(positions);

          return {
            path: file.filename,
            positions: combinedPositions
          };
        })
        .filter(Boolean);

      return handleReturnData(diffPositions);
    } catch (error: any) {
      return handleReturnError(error, InternalErrorCode.DIFF, 'Error fetching diff positions.');
    }
  }

  private combineConsecutiveLines(data: DiffLine[]): CombinedLineGroup[] {
    let result: CombinedLineGroup[] = [];

    if (data.length === 0) {
      return result;
    } // Return empty if there's no data

    let tempGroup: CombinedLineGroup = {
      startDiffPosition: data[0].line,
      endDiffPosition: data[0].line,
      content: ''
    };

    for (let index = 0; index < data.length; index++) {
      const currentLine = data[index];

      // Initialize the content of the first line with a code block
      if (index === 0) {
        tempGroup.content += `\`\`\`\`\ndiff\n`;
      }

      if (index > 0) {
        const prevLine = data[index - 1];

        if (currentLine.line === prevLine.line + 1) {
          tempGroup.endDiffPosition = currentLine.line;
          tempGroup.content += `\n${currentLine.content}`;
        } else {
          // Close the previous code block
          tempGroup.content += '\n```\n';
          result.push(tempGroup);

          // Start a new group
          tempGroup = {
            startDiffPosition: currentLine.line,
            endDiffPosition: currentLine.line,
            content: ''
          };

          // Start a new code block for the new line
          tempGroup.content += `\`\`\`diff\n${currentLine.content}`;
        }
      } else {
        // If it's the first line, add its content directly
        tempGroup.content += currentLine.content;
      }
    }

    // Close the last code block and push the final group
    tempGroup.content += `\\n\`\`\\n`;
    result.push(tempGroup);

    return result;
  }

  private async createApiKeyMissingComment(context: Context): Promise<void> {
    const replacement: TemplateReplacement = { apiKeyName: appConfig.openAi.apiKeyName };
    const template = Handlebars.compile(apiKeyMissingCommentTemplate);

    await this.commentService.createComment(context, template(replacement));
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
    const template = Handlebars.compile(skipCommentTemplate);

    return template(replacement);
  }

  private async generateAiReview(
    content: string,
    diff: string,
    apiKey: string,
    model?: OpenAiModel,
    conventions?: string
  ): Promise<string> {
    const openAi = createOpenAI({ apiKey, compatibility: 'strict' });

    const result = await generateText({
      model: openAi(model || appConfig.openAi.modelName),
      system:
        'This is a code review which has heavy experience in the reviewing pull request and gives necessary fixes, suggestions for the given diff changes by analyzing the given content',
      prompt: `content: ${content}, diff changes: ${this.cleanDiffString(diff)}`
    });

    return result.text;
  }

  private cleanDiffString(input: string): string {
    return input.replace(/^'|\+$/g, '').trim();
  }

  private async handleError(err: any, context: Context) {
    const { message, status } = err;
    const apiErrorComment = `An error occurred with the following details:\n- Message: ${message}\n- Status Code: ${status}`;

    await this.commentService.createComment(context, apiErrorComment);
  }
}
