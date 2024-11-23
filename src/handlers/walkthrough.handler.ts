import { RestEndpointMethodTypes } from '@octokit/plugin-rest-endpoint-methods';
import { generateObject, generateText } from 'ai';
import { Context } from 'probot';
import { z } from 'zod';
import { toneDetails } from '~common/consts';
import { Severity } from '~common/enums';
import { Handler } from '~common/interfaces';
import { Config, FileContent, WalkthroughFileContext } from '~common/types';
import { aiConfig, appConfig } from '~configs';
import { SystemError } from '~errors';
import { calculateContentTokens, isTextContent } from '~helpers';
import { CacheService, GitHubService, OpenAiService, QueueService, TemplateService } from '~services';
import {
  walkthroughCommentTemplate,
  walkthroughCreatePromptTemplate,
  walkthroughSystemTemplate,
  walkthroughUpdatePromptTemplate
} from '~templates';
import { WalkthroughSkipConditions } from '~utils';

export class WalkthroughHandler implements Handler<'pull_request'> {
  constructor(
    private readonly openAiService: OpenAiService,
    private readonly queueService: QueueService,
    private readonly cacheService: CacheService
  ) {}

  async handle(context: Context<'pull_request'>, apiKey: string, config: Config): Promise<void> {
    const shouldSkip = await new WalkthroughSkipConditions(context, config, this.cacheService, apiKey).shouldSkip();

    if (shouldSkip) {
      return;
    }

    const fileContents = await this.queueService.schedule(() => GitHubService.getPullRequestFilesContent(context));
    const fileContexts = await this.generateFileContexts(apiKey, fileContents);
    const existingComment = await this.findExistingComment(context);
    const walkthrough = await this.generateWalkthrough(
      apiKey,
      config,
      fileContexts,
      existingComment?.body?.split('<!-- heading title walkthrough -->')[1] // FIX: This is a temporary fix
    );

    if (existingComment?.id) {
      await this.queueService.schedule(() =>
        GitHubService.updateComment(
          context,
          existingComment.id,
          TemplateService.render(walkthroughCommentTemplate, {
            walkthrough,
            commentType: appConfig.metadata.walkthrough
          })
        )
      );
    } else {
      const commentBody = TemplateService.render(walkthroughCommentTemplate, {
        walkthrough,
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

  private async generateFileContexts(apiKey: string, fileContents: FileContent[]): Promise<WalkthroughFileContext[]> {
    try {
      const filesContexts = Promise.all(
        fileContents
          .filter((file) => isTextContent(file.content))
          .map(async (file) => {
            const contentTpm = calculateContentTokens(file.content ?? '', aiConfig.model.walkthrough);

            if (contentTpm > aiConfig.maxTpm) {
              return this.makeSkippedLargeFileContext(file);
            }

            return this.queueService.schedule(async () => {
              try {
                const result = await this.queueService.schedule(() =>
                  generateObject<WalkthroughFileContext>({
                    topP: aiConfig.topP.walkthrough,
                    model: this.openAiService.getModel(aiConfig.model.walkthrough, apiKey),
                    system: `This is a Context Generator AI system which reads the content of the file and generates the context for the given file.`,
                    prompt: `create a proper and clean context using these:\nFilename: ${file.name}\nPath: ${file.path}\nContent: ${file.content}`,
                    schema: z.object({
                      name: z.string().describe('The name of the file'),
                      path: z.string().describe('The path of the file'),
                      context: z.string().describe('The context of the file')
                    })
                  })
                );
                return result.object;
              } catch {
                // TODO I expect we don't need this line
                return this.makeSkippedLargeFileContext(file);
              }
            });
          })
      );

      return filesContexts;
    } catch (error) {
      throw new SystemError('Failed to generate walkthrough', Severity.ERROR, error);
    }
  }

  private async generateWalkthrough(
    apiKey: string,
    config: Config,
    walkthroughContexts: WalkthroughFileContext[],
    existingCommentBody: string | undefined
  ): Promise<string> {
    try {
      const filesContext = walkthroughContexts.map((file) => file.path + ': ' + file.context).join('\n');
      const result = await this.queueService.schedule(() =>
        generateText({
          topP: aiConfig.topP.walkthrough,
          model: this.openAiService.getModel(aiConfig.model.walkthrough, apiKey),
          system: TemplateService.render(walkthroughSystemTemplate, {
            tone: toneDetails[config.walkthrough.tone],
            language: config.language
          }),
          prompt: existingCommentBody
            ? TemplateService.render(walkthroughUpdatePromptTemplate, {
                existingWalkthrough: existingCommentBody,
                filesContext
              })
            : TemplateService.render(walkthroughCreatePromptTemplate, {
                filesContext
              })
        })
      );

      return result.text;
    } catch {
      // TODO I expect we should throw an exception here
      return 'No walkthrough available';
    }
  }

  private makeSkippedLargeFileContext(fileContent: FileContent): WalkthroughFileContext {
    const { name, path } = fileContent;

    return {
      name,
      path,
      context: "Skipped due to the API's rate limitation."
    };
  }
}
