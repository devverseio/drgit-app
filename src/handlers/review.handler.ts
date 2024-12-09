import { generateObject } from 'ai';
import { minimatch } from 'minimatch';
import { Context } from 'probot';
import { profileDetails, toneDetails } from '~common/consts';
import { Severity } from '~common/enums';
import { Handler } from '~common/interfaces';
import { CombinedLineGroup, Config, DiffLine, DiffPosition, ReviewObject } from '~common/types';
import { aiConfig } from '~configs';
import { SystemError } from '~errors';
import { cleanDiffString } from '~helpers';
import { reviewObjectSchema } from '~schemas';
import { AiService, AppService, CacheService, GitHubService, QueueService, TemplateService } from '~services';
import { reviewCommentTemplate, reviewPromptTemplate, reviewSystemTemplate } from '~templates';
import { ReviewSkipConditions } from '~utils';

export class ReviewHandler implements Handler<'pull_request'> {
  constructor(
    private readonly aiService: AiService,
    private readonly queueService: QueueService,
    private readonly cacheService: CacheService,
    private readonly appService: AppService
  ) {}

  async handle(context: Context<'pull_request'>, apiKey: string, config: Config): Promise<void> {
    const shouldSkip = await new ReviewSkipConditions(
      context,
      config,
      this.cacheService,
      this.appService,
      apiKey
    ).shouldSkip();

    if (shouldSkip) {
      return;
    }
    const pathBasedInstructions = config.review['path-based-instructions'];

    const fileContents = await this.queueService.schedule(() => GitHubService.getPullRequestFilesContent(context));
    const diffPositions = await this.getDiffPositions(context);

    await Promise.all(
      fileContents.flatMap((file) => {
        const combinedDiff = diffPositions.find((diffFile) => diffFile.path === file.name)?.positions;

        if (combinedDiff) {
          return combinedDiff.map(async (diff) => {
            const instruction = pathBasedInstructions.find((instruction) => {
              const pattern = instruction.path;

              return minimatch(file.name, pattern);
            });

            const { commitableSuggestion, review, shouldReview } = await this.generateReport(
              apiKey,
              config,
              file.content,
              diff.content,
              instruction?.instructions
            );

            if (!shouldReview) {
              return null;
            }

            const comment = TemplateService.render(reviewCommentTemplate, {
              review,
              commitableSuggestion
            });

            return this.queueService.schedule(() =>
              GitHubService.createInlineReviewComment(context, comment, file.name, diff.endDiffPosition)
            );
          });
        }

        return [];
      })
    );
  }

  private async getDiffPositions(context: Context<'pull_request'>): Promise<DiffPosition[]> {
    try {
      const files = await this.queueService.schedule(() => GitHubService.listFiles(context));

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
    } catch (error) {
      throw new SystemError('Error fetching diff positions', Severity.ERROR, error);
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

  private async generateReport(
    apiKey: string,
    config: Config,
    content: string,
    diff: string,
    instruction: string | undefined
  ): Promise<ReviewObject> {
    const prompt = TemplateService.render(reviewPromptTemplate, {
      content,
      diff: cleanDiffString(diff)
    });
    const system = TemplateService.render(reviewSystemTemplate, {
      tone: toneDetails[config.review.tone],
      language: config.language,
      profile: profileDetails[config.review.tools.profile]
    });

    const promptWithPathInstructions = `${prompt}\n\n Also strictly consider the following instructions and use them in your review.\nInstructions:\n${instruction}`;

    return this.queueService.schedule(async () => {
      try {
        const result = await generateObject<ReviewObject>({
          model: this.aiService.getModel(aiConfig.model.incrementalReview, apiKey),
          topP: aiConfig.topP.review,
          system,
          prompt: !!instruction ? promptWithPathInstructions : prompt,
          schema: reviewObjectSchema
        });

        return result.object;
      } catch (error) {
        throw new SystemError('Failed to generate review', Severity.ERROR, error);
      }
    });
  }
}
