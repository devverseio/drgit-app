import { RestEndpointMethodTypes } from '@octokit/plugin-rest-endpoint-methods';
import { generateObject } from 'ai';
import { Context } from 'probot';
import { z } from 'zod';
import { toneDetails } from '~common/consts';
import { Handler } from '~common/interfaces';
import { Config, SummaryObject } from '~common/types';
import { aiConfig, appConfig } from '~configs';
import { AiService, CacheService, GitHubService, QueueService, TemplateService } from '~services';
import { summaryCommentTemplate, summaryCreatePromptTemplate, summarySystemTemplate } from '~templates';
import { SummarySkipConditions } from '~utils';

export class SummaryHandler implements Handler<'pull_request'> {
  constructor(
    private readonly aiService: AiService,
    private readonly queueService: QueueService,
    private readonly cacheService: CacheService
  ) {}

  async handle(context: Context<'pull_request'>, apiKey: string, config: Config): Promise<void> {
    const shouldSkip = await new SummarySkipConditions(context, config, this.cacheService, apiKey).shouldSkip();

    if (shouldSkip) {
      return;
    }

    const summaryObject = await this.generateFileContexts(apiKey, config);
    const summary = this.generateMarkdown(summaryObject.data);
    const existingComment = await this.findExistingComment(context);

    if (existingComment?.id) {
      await this.queueService.schedule(() =>
        GitHubService.updateComment(
          context,
          existingComment.id,
          TemplateService.render(summaryCommentTemplate, {
            summary,
            commentType: appConfig.metadata.summary
          })
        )
      );
    } else {
      const commentBody = TemplateService.render(summaryCommentTemplate, {
        summary,
        commentType: appConfig.metadata.summary
      });

      await this.queueService.schedule(() => GitHubService.createComment(context, commentBody));
    }
  }

  private async findExistingComment(
    context: Context<'pull_request'>
  ): Promise<RestEndpointMethodTypes['issues']['listComments']['response']['data'][number] | undefined> {
    const comments = await this.queueService.schedule(() => GitHubService.paginateListComments(context));

    return comments.find((comment) => comment.body?.includes(appConfig.metadata.summary));
  }

  private generateMarkdown(data: SummaryObject['data']): string {
    const groupedData = data.reduce((acc: Record<string, string[]>, item) => {
      acc[item.type] = acc[item.type] || [];
      acc[item.type].push(item.description);

      return acc;
    }, {});

    return Object.entries(groupedData)
      .map(([type, descriptions]) => {
        const description = descriptions.map((description) => `  - ${description}`).join('\n');

        return `- **${type}**\n${description}`;
      })
      .join('\n');
  }

  private async generateFileContexts(apiKey: string, config: Config): Promise<SummaryObject> {
    const result = await this.queueService.schedule(() =>
      generateObject<SummaryObject>({
        topP: aiConfig.topP.summary,
        model: this.aiService.getModel(aiConfig.model.summary, apiKey, true),
        system: TemplateService.render(summarySystemTemplate, {
          tone: toneDetails[config.summary.tone],
          language: config.language
        }),
        prompt: TemplateService.render(summaryCreatePromptTemplate, {
          tone: toneDetails[config.summary.tone],
          language: config.language
        }),
        schema: z.object({
          data: z.array(
            z.object({
              type: z
                .string()
                .describe(
                  'The type of change made across the files, such as fix, refactor, feature, chore, test, documentation, etc.'
                ),
              description: z.string().describe('A summary description of the changes made for this type')
            })
          )
        })
      })
    );
    return result.object;
  }
}
