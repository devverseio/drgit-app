import { RestEndpointMethodTypes } from '@octokit/plugin-rest-endpoint-methods';
import { generateObject } from 'ai';
import { Context } from 'probot';
import { z } from 'zod';
import { toneDetails } from '~common/consts';
import { Severity } from '~common/enums';
import { Handler } from '~common/interfaces';
import { Config, FileContent, Walkthrough } from '~common/types';
import { aiConfig, appConfig } from '~configs';
import { SystemError } from '~errors';
import { AiService, CacheService, GitHubService, QueueService, TemplateService } from '~services';
import { walkthroughCommentTemplate, walkthroughCreatePromptTemplate, walkthroughSystemTemplate } from '~templates';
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
    const walkthroughData = await this.generateWalkthrough(apiKey, config, fileContents);
    const existingComment = await this.findExistingComment(context);
    const changesTable = this.generateMarkdownTable(walkthroughData.changes);

    if (existingComment?.id) {
      await this.queueService.schedule(() =>
        GitHubService.updateComment(
          context,
          existingComment.id,
          TemplateService.render(walkthroughCommentTemplate, {
            walkthrough: walkthroughData.walkthrough,
            changesTable,
            commentType: appConfig.metadata.walkthrough
          })
        )
      );
    } else {
      const commentBody = TemplateService.render(walkthroughCommentTemplate, {
        walkthrough: walkthroughData.walkthrough,
        changesTable,
        commentType: appConfig.metadata.walkthrough
      });

      await this.queueService.schedule(() => GitHubService.createComment(context, commentBody));
    }
  }

  private async findExistingComment(
    context: Context<'pull_request'>
  ): Promise<RestEndpointMethodTypes['issues']['listComments']['response']['data'][number] | undefined> {
    const comments = await this.queueService.schedule(() => GitHubService.paginateListComments(context));

    return comments.find((comment) => comment.body?.includes(appConfig.metadata.walkthrough));
  }

  private generateMarkdownTable(changes: Walkthrough['changes']): string {
    let markdownTable = `| Filename          | Change Description |\n`;
    markdownTable += `|-------------------|--------------------|\n`;

    changes.forEach(({ filename, change }) => {
      markdownTable += `| ${filename} | ${change} |\n`;
    });

    return markdownTable;
  }

  private async generateWalkthrough(apiKey: string, config: Config, fileContents: FileContent[]): Promise<Walkthrough> {
    try {
      const result = await this.queueService.schedule(() =>
        generateObject<Walkthrough>({
          topP: aiConfig.topP.walkthrough,
          model: this.aiService.getModel(aiConfig.model.walkthrough, apiKey, true),
          system: TemplateService.render(walkthroughSystemTemplate, {
            tone: toneDetails[config.walkthrough.tone],
            language: config.language
          }),
          prompt: TemplateService.render(walkthroughCreatePromptTemplate, {
            filesContext: JSON.stringify(fileContents)
          }),
          schema: z.object({
            walkthrough: z
              .string()
              .describe('A detailed walkthrough summarizing the changes and their impact across the files.'),
            changes: z.array(
              z.object({
                filename: z
                  .string()
                  .describe('The name of the file that was changed, e.g., main.js, user.controller.js'),
                change: z
                  .string()
                  .describe(
                    "A description of the changes made in the file, e.g., 'added a new function to handle user authentication'."
                  )
              })
            )
          })
        })
      );
      return result.object;
    } catch (error) {
      throw new SystemError('Failed to generate walkthrough', Severity.ERROR, error);
    }
  }
}
