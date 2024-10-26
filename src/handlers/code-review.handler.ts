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
import { apiKeyMissingCommentTemplate, skipCommentTemplate } from '~templates';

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
        // TODO Skip creating a comment if the branch is skipped, it's not required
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
            const result = await this.generateAiReview(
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

  private async generateAiReview(
    content: string,
    diff: string,
    model: OpenAiModel,
    openAiProvider: OpenAIProvider,
    conventions?: string
  ): Promise<string> {
    const contentTokens = calculateContentTokens(content + ' ' + this.cleanDiffString(diff), model);

    try {
      const result = await generateText({
        model: openAiProvider(model),
        topP: 0.1, // Limits to the top 10% probability mass
        // topK: 30, // Considers the top 30 tokens, ensuring a balance of precision and flexibility
        // temperature: 0.2, // Keeps randomness low for consistent, precise outputs
        system: `Advanced code review for analyzing pull request diffs with exact and actionable suggestions, focusing on code quality, security, and performance. Provides necessary fixes only within the specified diff, using the markdown diff format for code updates.`,
        prompt: `Code context: ${content}. Diff to review: ${this.cleanDiffString(diff)}. Analyze the diff and suggest precise improvements, if any, using this markdown format for code changes:
\`\`\`diff
+ addition
- removal
\`\`\`
Indicate only necessary changes with clear guidance on what to add and remove.`
      });

      return result.text;
    } catch (err: any) {
      throw new GenerateReportError(
        `An error occurred while generating the review: ${err.message} and token length: ${contentTokens}`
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

      const apiErrorComment = `### ❌ An error occurred
- **Error Name**: ${name}
- **Message**: ${message}
- **Code**: ${errorCode}
- **Stack Trace**:
\`\`\`
${stack || 'No stack trace available'}
\`\`\`
`;

      await this.commentService.createComment(context, apiErrorComment);
    } else {
      await this.commentService.createComment(context, 'An unknown error occurred that is not an instance of Error.');
    }
  }
}
