import { OpenAIProvider } from '@ai-sdk/openai';
import { Label } from '@octokit/webhooks-types';
import { generateText } from 'ai';
import { Context } from 'probot';
import { toneDescription } from '~common/consts';
import { SupportedOpenAiModel } from '~common/enums';
import { CombinedLineGroup, Config, DiffLine, DiffPosition, TemplateReplacement } from '~common/types';
import { appConfig } from '~configs';
import { DiffError, GenerateReportError } from '~errors';
import { getPullRequestFilesContent } from '~helpers';
import { AppService, CommentService, ConfigService, OpenAiService, TemplateService } from '~services';
import {
  apiKeyMissingCommentTemplate,
  codeReviewPromptTemplate,
  codeReviewSystemTemplate,
  errorOccurredCommentTemplate,
  richErrorOccurredCommentTemplate,
  skipCommentTemplate
} from '~templates';

export class CodeReviewHandler {
  private context!: Context<'pull_request'>;

  constructor(
    private commentService: CommentService,
    private configService: ConfigService,
    private templateService: TemplateService,
    private openAiService: OpenAiService,
    private appService: AppService
  ) {}

  async handle(context: Context<'pull_request'>): Promise<void> {
    this.context = context;

    try {
      const [apiKey, config] = await Promise.all([
        this.configService.getApiKey(this.context),
        this.configService.getConfig(this.context)]);

      if (!apiKey) {
        await this.createApiKeyMissingComment(this.context);
        return;
      }

      const shouldSkipProcess = await this.shouldSkipProcess(config);

      if (shouldSkipProcess) {
        const body = await this.makeSkipComment();

        await this.commentService.createComment(this.context, body);

        return;
      }

      const fileContents = await getPullRequestFilesContent(this.context);
      const diffPositions = await this.getDiffPositions();
      const openAiProvider = this.openAiService.createProvider(apiKey);

      await Promise.all(
        fileContents.flatMap(async (file) => {
          const combinedDiff = diffPositions.find((diffFile) => diffFile?.path === file.name)?.positions;

          if (combinedDiff) {
            return Promise.all(
              combinedDiff.map(async (diff) => {
                const result = await this.generateReport(
                  file.content,
                  diff.content,
                  config.openAiModel,
                  openAiProvider,
                  config
                );

                return this.commentService.createReview(this.context, result, file.name, diff.endDiffPosition);
              })
            );
          }

          return [];
        })
      );
    } catch (error) {
      this.handleError(error);
    }
  }

  private async getDiffPositions(): Promise<DiffPosition[]> {
    const { owner, repo } = this.context.repo();
    const pullRequestNumber = this.context.payload.pull_request.number;

    try {
      const files = await this.context.octokit.pulls.listFiles({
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

  private async shouldSkipProcess(config: Config): Promise<boolean> {
    const { labels } = this.context.payload.pull_request;
    const shouldSkipForLabels = await this.shouldSkipForLabels(config, labels);

    return this.shouldSkipForBranches(config) || shouldSkipForLabels;
  }

  private async shouldSkipForLabels(config: Config, labels: Label[]): Promise<boolean> {
    const slug = await this.appService.getAppSlug(this.context);
    return config.run === 'labels' && !labels.some((label) => label.name === slug);
  }

  private shouldSkipForBranches(config: Config): boolean {
    return (
      config.run === 'branches' &&
      !!config.branches?.length &&
      !config.branches.some((branch) => new RegExp(branch).test(this.context.payload.pull_request.head.ref))
    );
  }

  private async makeSkipComment(): Promise<string> {
    const replacement: TemplateReplacement = {
      branchName: this.context.payload.pull_request.head.ref,
      configFileName: appConfig.github.configFileName,
      drGitHubLabelName: await this.appService.getAppSlug(this.context)
    };

    return this.templateService.render(skipCommentTemplate, replacement);
  }

  private async generateReport(
    content: string,
    diff: string,
    model: SupportedOpenAiModel,
    openAiProvider: OpenAIProvider,
    config: Config
  ): Promise<string> {
    const replacement: TemplateReplacement = { content, diff: this.cleanDiffString(diff) };
    const prompt = this.templateService.render(codeReviewPromptTemplate, replacement);
    const system = this.templateService.render(codeReviewSystemTemplate, {
      tone: config.tone,
      toneDescription: toneDescription[config.tone],
      language: config.language
    });

    try {
      const result = await generateText({
        model: openAiProvider(model),
        topP: appConfig.openAi.codeReviewTopP,
        system,
        prompt
      });

      return result.text;
    } catch (error: unknown) {
      const errorMessage = error instanceof Error ? error.message : 'An unknown error occurred';
      throw new GenerateReportError(`Error generating review: ${errorMessage}`);
    }
  }

  private cleanDiffString(input: string): string {
    return input.replace(/^'|\+$/g, '').trim();
  }

  private async handleError(error: unknown): Promise<void> {
    if (error instanceof Error) {
      const replacement: TemplateReplacement = {
        name: error.name,
        message: error.message,
        stack: error.stack || 'No stack trace available'
      };
      await this.commentService.createComment(
        this.context,
        this.templateService.render(richErrorOccurredCommentTemplate, replacement)
      );
    } else {
      await this.commentService.createComment(this.context, this.templateService.render(errorOccurredCommentTemplate));
    }
  }
}
