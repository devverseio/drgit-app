import { OpenAIProvider } from '@ai-sdk/openai';
import { generateText } from 'ai';
import { Context } from 'probot';
import { profileDescription, toneDescription } from '~common/consts';
import { CombinedLineGroup, Config, DiffLine, DiffPosition, TemplateReplacement } from '~common/types';
import { aiConfig, appConfig } from '~configs';
import { DiffError, GenerateReportError } from '~errors';
import { cleanDiffString } from '~helpers';
import { ConfigService, GitHubService, OpenAiService, RateLimitedQueueService, TemplateService } from '~services';
import {
  apiKeyMissingCommentTemplate,
  errorOccurredCommentTemplate,
  reviewPromptTemplate,
  reviewSystemTemplate,
  richErrorOccurredCommentTemplate
} from '~templates';

export class ReviewHandler {
  private context!: Context<'pull_request'>;
  private config!: Config;

  constructor(
    private readonly configService: ConfigService,
    private readonly openAiService: OpenAiService,
    private readonly queueService: RateLimitedQueueService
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

      this.config = config;

      if (this.shouldSkip()) {
        return;
      }

      const fileContents = await GitHubService.getPullRequestFilesContent(this.context);
      const diffPositions = await this.getDiffPositions();
      const openAiProvider = this.openAiService.createProvider(apiKey);

      await Promise.all(
        fileContents.flatMap(async (file) => {
          const combinedDiff = diffPositions.find((diffFile) => diffFile?.path === file.name)?.positions;

          if (combinedDiff) {
            return Promise.all(
              combinedDiff.map(async (diff) => {
                const result = await this.generateReport(file.content, diff.content, openAiProvider);

                return GitHubService.createInlineReviewComment(this.context, result, file.name, diff.endDiffPosition);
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
    const replacement: TemplateReplacement = { apiKeyName: appConfig.openAiApiKeyName };

    await GitHubService.createComment(context, TemplateService.render(apiKeyMissingCommentTemplate, replacement));
  }

  private shouldSkip(): boolean {
    const skipChecks: Array<() => boolean> = [
      (): boolean => !this.config.review.enabled,
      (): boolean => this.shouldSkipForLabels(),
      (): boolean => this.shouldSkipForTitles(),
      (): boolean => this.shouldSkipForBranches(),
      (): boolean => this.shouldSkipForClosedPullRequests(),
      (): boolean => this.shouldSkipForDraftPullRequests(),
      (): boolean => this.shouldSkipForLockedPullRequests(),
      (): boolean => this.shouldSkipForMergedPullRequests(),
      (): boolean => this.shouldSkipUser()
    ];

    return skipChecks.some((check) => check());
  }

  private shouldSkipForClosedPullRequests(): boolean {
    const { state } = this.context.payload.pull_request;

    return this.config.review['stop-on']['pull-requests'].closed && state === 'closed';
  }

  private shouldSkipForDraftPullRequests(): boolean {
    const { draft } = this.context.payload.pull_request;

    return this.config.review['stop-on']['pull-requests'].draft && draft;
  }

  private shouldSkipForLockedPullRequests(): boolean {
    const { locked } = this.context.payload.pull_request;

    return this.config.review['stop-on']['pull-requests'].locked && locked;
  }

  private shouldSkipForMergedPullRequests(): boolean {
    const { merged } = this.context.payload.pull_request;

    return this.config.review['stop-on']['pull-requests'].merged && !!merged;
  }

  private shouldSkipForLabels(): boolean {
    const { labels } = this.context.payload.pull_request;

    return this.config.review.ignore['pull-requests'].label.some((ignored) =>
      labels.some((label) => label.name.toLowerCase().includes(ignored.toLowerCase()))
    );
  }

  private shouldSkipForTitles(): boolean {
    const { title } = this.context.payload.pull_request;

    return this.config.review.ignore['pull-requests'].title.some((ignored) =>
      title.toLowerCase().includes(ignored.toLowerCase())
    );
  }

  private shouldSkipForBranches(): boolean {
    const { ref } = this.context.payload.pull_request.head;

    return this.config.review.ignore['pull-requests'].branch.some((ignored) =>
      ref.toLowerCase().includes(ignored.toLowerCase())
    );
  }

  private shouldSkipUser(): boolean {
    const { user } = this.context.payload.pull_request;
    const { always, never } = this.config.review.allow['pull-requests'];

    // Allow everyone if both lists are empty
    if (!always.length && !never.length) {
      return false;
    }

    const username = user.login.toLowerCase();

    // Skip if user is excepted or not explicitly allowed
    return (
      never.some((handle) => handle.toLowerCase() === username) ||
      !always.some((handle) => handle.toLowerCase() === username)
    );
  }

  private async generateReport(content: string, diff: string, openAiProvider: OpenAIProvider): Promise<string> {
    const prompt = TemplateService.render(reviewPromptTemplate, {
      content,
      diff: cleanDiffString(diff)
    });
    const system = TemplateService.render(reviewSystemTemplate, {
      tone: toneDescription[this.config.review.tone],
      language: this.config.language,
      profile: profileDescription[this.config.review.tools.profile]
    });

    return this.queueService.schedule(async () => {
      try {
        const result = await generateText({
          model: openAiProvider(aiConfig.models.review),
          topP: aiConfig.reviewTopP,
          system,
          prompt
        });

        return result.text;
      } catch (error: unknown) {
        throw new GenerateReportError(
          `Error generating review: ${error instanceof Error ? error.message : 'An unknown error occurred'}`
        );
      }
    });
  }

  private async handleError(error: unknown): Promise<void> {
    if (error instanceof Error) {
      const replacement: TemplateReplacement = {
        name: error.name,
        message: error.message,
        stack: error.stack || 'No stack trace available'
      };
      await GitHubService.createComment(
        this.context,
        TemplateService.render(richErrorOccurredCommentTemplate, replacement)
      );
    } else {
      await GitHubService.createComment(this.context, TemplateService.render(errorOccurredCommentTemplate));
    }
  }
}
