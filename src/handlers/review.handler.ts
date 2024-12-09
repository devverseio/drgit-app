import { RestEndpointMethodTypes } from '@octokit/plugin-rest-endpoint-methods';
import { generateObject } from 'ai';
import { minimatch } from 'minimatch';
import { Context } from 'probot';
import { profileDetails, toneDetails } from '~common/consts';
import { Severity } from '~common/enums';
import { Handler } from '~common/interfaces';
import { Config, Diff, ReviewObject } from '~common/types';
import { aiConfig } from '~configs';
import { SystemError } from '~errors';
import { cleanDiffString } from '~helpers';
import { reviewObjectSchema } from '~schemas';
import { AiService, AppService, CacheService, GitHubService, QueueService, TemplateService } from '~services';
import { reviewCommentTemplate, reviewPromptTemplate, reviewSystemTemplate } from '~templates';
import { extractDiffFromPatch as extractDiffLineFromPatch, ReviewSkipConditions } from '~utils';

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
    const files = await this.queueService.schedule(() => GitHubService.listFiles(context));
    const diffs = await this.findDiffs(files);

    await Promise.all(
      fileContents.flatMap((file) => {
        const diffLines = diffs.find((diff) => diff.path === file.name)?.lines;

        if (diffLines) {
          return diffLines.map(async (diffLine) => {
            const instruction = pathBasedInstructions.find((instruction) => {
              const pattern = instruction.path;

              return minimatch(file.name, pattern);
            });

            // TODO Maybe we should make review comments on deletions too, deletions don't support suggestions
            const { commitableSuggestion, review, shouldReview } = await this.generateReport(
              apiKey,
              config,
              file.content,
              diffLine.addition,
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
              GitHubService.createInlineReviewComment(context, comment, file.name, diffLine.start, diffLine.end)
            );
          });
        }

        return [];
      })
    );
  }

  private async findDiffs(files: RestEndpointMethodTypes['pulls']['listFiles']['response']['data']): Promise<Diff[]> {
    try {
      return files.flatMap<Diff>((file) => {
        if (file.patch) {
          const diffLine = extractDiffLineFromPatch(file.patch);

          return { path: file.filename, lines: diffLine };
        }

        // If the patch field is undefined, it typically indicates that there are no changes to the file
        return [];
      });
    } catch (error) {
      throw new SystemError('Failed to fetch diff positions', Severity.ERROR, error);
    }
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
