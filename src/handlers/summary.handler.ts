import { RestEndpointMethodTypes } from '@octokit/plugin-rest-endpoint-methods';
import { generateObject } from 'ai';
import { Context } from 'probot';
import { toneDetails } from '~common/consts';
import { Severity } from '~common/enums';
import { Handler } from '~common/interfaces';
import { Config, FileContent, SummaryObject } from '~common/types';
import { aiConfig, appConfig } from '~configs';
import { SystemError } from '~errors';
import { addMetadataToComment } from '~helpers';
import { summaryObjectSchema } from '~schemas';
import { AiService, CacheService, GitHubService, QueueService, TemplateService } from '~services';
import { summaryCommentTemplate, summaryPromptTemplate, summarySystemTemplate } from '~templates';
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

    const fileContents = await this.queueService.schedule(() => GitHubService.getPullRequestFilesContent(context));
    const summaryObject = await this.generateSummaryObject(apiKey, config, fileContents);
    const summary = this.generateMarkdown(summaryObject.data);
    const existingComment = await this.findExistingComment(context);

    if (existingComment?.id) {
      const commentBody = addMetadataToComment(
        TemplateService.render(summaryCommentTemplate, {
          summary
        }),
        appConfig.metadata.summary
      );

      await this.queueService.schedule(() => GitHubService.updateComment(context, existingComment.id, commentBody));
    } else {
      const commentBody = addMetadataToComment(
        TemplateService.render(summaryCommentTemplate, {
          summary
        }),
        appConfig.metadata.summary
      );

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

  private async generateSummaryObject(
    apiKey: string,
    config: Config,
    fileContents: FileContent[]
  ): Promise<SummaryObject> {
    const filesContext = JSON.stringify(fileContents);

    try {
      const result = await this.queueService.schedule(() =>
        generateObject<SummaryObject>({
          topP: aiConfig.topP.summary,
          model: this.aiService.getModel(aiConfig.model.summary, apiKey),
          system: TemplateService.render(summarySystemTemplate, {
            tone: toneDetails[config.summary.tone],
            language: config.language
          }),
          prompt: TemplateService.render(summaryPromptTemplate, {
            tone: toneDetails[config.summary.tone],
            language: config.language,
            filesContext
          }),
          schema: summaryObjectSchema
        })
      );

      return result.object;
    } catch (error) {
      throw new SystemError('Failed to generate summary object', Severity.ERROR, error);
    }
  }
}
