import { RestEndpointMethodTypes } from '@octokit/plugin-rest-endpoint-methods';
import { generateObject } from 'ai';
import { Context } from 'probot';
import { z } from 'zod';
import { toneDetails } from '~common/consts';
import { Handler } from '~common/interfaces';
import { Config, FileContent, Summary } from '~common/types';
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

    const fileContents = await this.queueService.schedule(() => GitHubService.getPullRequestFilesContent(context));
    const summaryData = await this.generateFileContexts(apiKey, config, fileContents);
    const markdown = this.generateMarkdown(summaryData);
    const existingComment = await this.findExistingComment(context);

    if (existingComment?.id) {
      await this.queueService.schedule(() =>
        GitHubService.updateComment(
          context,
          existingComment.id,
          TemplateService.render(summaryCommentTemplate, {
            summary: markdown,
            commentType: appConfig.metadata.summary
          })
        )
      );
    } else {
      const commentBody = TemplateService.render(summaryCommentTemplate, {
        summary: markdown,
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

  private generateMarkdown(data: Summary[]): string {
    const groupedData = data.reduce((acc: { [key: string]: string[] }, item) => {
      if (!acc[item.type]) {
        acc[item.type] = [];
      }
      acc[item.type].push(item.description);
      return acc;
    }, {});

    let markdown = '';

    for (const [type, descriptions] of Object.entries(groupedData)) {
      markdown += `- **${type}**\n`;
      descriptions.forEach((description) => {
        markdown += `  - ${description}\n`;
      });
    }

    return markdown;
  }

  private async generateFileContexts(apiKey: string, config: Config, fileContents: FileContent[]): Promise<Summary[]> {
    try {
      const result = await this.queueService.schedule(() =>
        generateObject({
          topP: aiConfig.topP.summary,
          model: this.aiService.getModel(aiConfig.model.summary, apiKey),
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
      return result.object.data;
    } catch {
      // FIX: use mail service to send error message to the developer
      return fileContents.map((fileContent) => this.makeSkippedLargeFileContext(fileContent));
    }
  }

  private makeSkippedLargeFileContext(fileContent: FileContent): Summary {
    const { name, path } = fileContent;

    return {
      type: 'skipped',
      description: `The file ${name} at ${path} is too large to process.`
    };
  }
}
