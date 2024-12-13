import { RestEndpointMethodTypes } from '@octokit/plugin-rest-endpoint-methods';
import { generateObject } from 'ai';
import { Context } from 'probot';
import { toneDetails } from '~common/consts';
import { Severity } from '~common/enums';
import { Handler } from '~common/interfaces';
import { Config, FileContent, WalkthroughObject } from '~common/types';
import { aiConfig, appConfig } from '~configs';
import { SystemError } from '~errors';
import { addMetadataToComment } from '~helpers';
import { walkthroughObjectSchema } from '~schemas';
import { AiService, CacheService, GitHubService, QueueService, TemplateService } from '~services';
import { walkthroughCommentTemplate, walkthroughPromptTemplate, walkthroughSystemTemplate } from '~templates';
import { WalkthroughSkipConditions } from '~utils';

export class WalkthroughHandler implements Handler<'pull_request'> {
  constructor(
    private readonly aiService: AiService,
    private readonly queueService: QueueService,
    private readonly cacheService: CacheService
  ) {}

  async handle(context: Context<'pull_request'>, apiKey: string, config: Config): Promise<void> {
    const shouldSkip = await new WalkthroughSkipConditions(context, config, this.cacheService, apiKey).shouldSkip();

    if (shouldSkip) {
      return;
    }

    const fileContents = await this.queueService.schedule(() => GitHubService.getPullRequestFilesContent(context));
    const walkthroughObject = await this.generateWalkthroughObject(apiKey, config, fileContents);
    const existingComment = await this.findExistingComment(context);
    const changes = this.generateMarkdown(walkthroughObject.changes);

    if (existingComment?.id) {
      const commentBody = addMetadataToComment(
        TemplateService.render(walkthroughCommentTemplate, {
          description: walkthroughObject.description,
          changes
        }),
        appConfig.metadata.walkthrough
      );

      await this.queueService.schedule(() => GitHubService.updateComment(context, existingComment.id, commentBody));
    } else {
      const commentBody = addMetadataToComment(
        TemplateService.render(walkthroughCommentTemplate, {
          description: walkthroughObject.description,
          changes
        }),
        appConfig.metadata.walkthrough
      );

      await this.queueService.schedule(() => GitHubService.createComment(context, commentBody));
    }
  }

  private async findExistingComment(
    context: Context<'pull_request'>
  ): Promise<RestEndpointMethodTypes['issues']['listComments']['response']['data'][number] | undefined> {
    const comments = await this.queueService.schedule(() => GitHubService.paginateListComments(context));

    return comments.find((comment) => comment.body?.includes(appConfig.metadata.walkthrough));
  }

  private generateMarkdown(changes: WalkthroughObject['changes']): string {
    const header = `| Filename          | Change Description |\n|-------------------|--------------------|\n`;
    const rows = changes.map(({ filename, change }) => `| ${filename} | ${change} |`).join('\n');

    return header + rows;
  }

  private async generateWalkthroughObject(
    apiKey: string,
    config: Config,
    fileContents: FileContent[]
  ): Promise<WalkthroughObject> {
    const filesContext = JSON.stringify(fileContents);

    try {
      const result = await this.queueService.schedule(() =>
        generateObject<WalkthroughObject>({
          topP: aiConfig.topP.walkthrough,
          model: this.aiService.getModel(aiConfig.model.walkthrough, apiKey),
          system: TemplateService.render(walkthroughSystemTemplate, {
            tone: toneDetails[config.walkthrough.tone],
            language: config.language
          }),
          prompt: TemplateService.render(walkthroughPromptTemplate, {
            filesContext
          }),
          schema: walkthroughObjectSchema
        })
      );

      return result.object;
    } catch (error) {
      throw new SystemError('Failed to generate walkthrough object', Severity.ERROR, error);
    }
  }
}
