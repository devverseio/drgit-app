import { RestEndpointMethodTypes } from '@octokit/plugin-rest-endpoint-methods';
import { generateObject, generateText } from 'ai';
import { Context } from 'probot';
import { z } from 'zod';
import { toneDetails } from '~common/consts';
import { Severity } from '~common/enums';
import { Handler } from '~common/interfaces';
import { Config, FileContent, SummaryFileContext } from '~common/types';
import { aiConfig, appConfig } from '~configs';
import { SystemError } from '~errors';
import { calculateContentTokens, isTextContent } from '~helpers';
import { CacheService, GitHubService, OpenAiService, QueueService, TemplateService } from '~services';
import {
  summaryCommentTemplate,
  summaryCreatePromptTemplate,
  summarySystemTemplate,
  summaryUpdatePromptTemplate
} from '~templates';
import { SummarySkipConditions } from '~utils';

export class SummaryHandler implements Handler<'pull_request'> {
  constructor(
    private readonly openAiService: OpenAiService,
    private readonly queueService: QueueService,
    private readonly cacheService: CacheService
  ) {}

  async handle(context: Context<'pull_request'>, apiKey: string, config: Config): Promise<void> {
    const shouldSkip = await new SummarySkipConditions(context, config, this.cacheService, apiKey).shouldSkip();

    if (shouldSkip) {
      return;
    }

    const fileContents = await this.queueService.schedule(() => GitHubService.getPullRequestFilesContent(context));
    const summaryFileContexts = await this.generateFileContexts(apiKey, fileContents);
    const existingComment = await this.findExistingComment(context);
    const summary = await this.generateSummary(apiKey, config, summaryFileContexts, existingComment?.body);

    if (existingComment?.id) {
      await this.queueService.schedule(() => GitHubService.updateComment(context, existingComment.id, summary));
    } else {
      const commentBody = TemplateService.render(summaryCommentTemplate, {
        summary,
        commentType: appConfig.metadata.summary,
        editedAt: new Date().toUTCString()
      });

      await this.queueService.schedule(() => GitHubService.createComment(context, commentBody));
    }
  }

  private async findExistingComment(
    context: Context<'pull_request'>
  ): Promise<RestEndpointMethodTypes['issues']['listComments']['response']['data'][number] | undefined> {
    const {
      octokit,
      payload: { repository, pull_request }
    } = context;

    const comments = await this.queueService.schedule(() =>
      octokit.paginate(octokit.issues.listComments, {
        owner: repository.owner.login,
        repo: repository.name,
        issue_number: pull_request.number
      })
    );

    return comments.find((comment) => comment.body?.includes(appConfig.metadata.summary));
  }

  private async generateFileContexts(apiKey: string, fileContents: FileContent[]): Promise<SummaryFileContext[]> {
    try {
      const filesContexts = Promise.all(
        fileContents
          .filter((file) => isTextContent(file.content))
          .map(async (file) => {
            const contentTpm = calculateContentTokens(file.content ?? '', aiConfig.model.summary);

            if (contentTpm > aiConfig.maxTpm) {
              return this.makeSkippedLargeFileContext(file);
            }

            return this.queueService.schedule(async () => {
              try {
                const result = await this.queueService.schedule(() =>
                  generateObject<SummaryFileContext>({
                    topP: aiConfig.topP.summary,
                    model: this.openAiService.getModel(aiConfig.model.summary, apiKey),
                    system: `This is a Context Generator AI system which reads the content of the file and generates the context for the given file.`,
                    prompt: `Filename: ${file.name}\nPath: ${file.path}\nContent:\n${file.content}`,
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
      throw new SystemError('Failed to generate summary', Severity.ERROR, error);
    }
  }

  private async generateSummary(
    apiKey: string,
    config: Config,
    summaryContexts: SummaryFileContext[],
    existingSummaryCommentBody: string | undefined
  ): Promise<string> {
    try {
      const filesContext = summaryContexts.map((file) => file.path + ': ' + file.context).join('\n');
      const result = await this.queueService.schedule(() =>
        generateText({
          topP: aiConfig.topP.summary,
          model: this.openAiService.getModel(aiConfig.model.summary, apiKey),
          system: TemplateService.render(summarySystemTemplate, {
            tone: toneDetails[config.summary.tone],
            language: config.language
          }),
          prompt: existingSummaryCommentBody
            ? TemplateService.render(summaryUpdatePromptTemplate, {
                existingSummary: existingSummaryCommentBody,
                filesContext
              })
            : TemplateService.render(summaryCreatePromptTemplate, {
                filesContext
              })
        })
      );

      return result.text;
    } catch {
      // TODO I expect we should throw an exception here
      return 'No summary available';
    }
  }

  private makeSkippedLargeFileContext(fileContent: FileContent): SummaryFileContext {
    const { name, path } = fileContent;

    return {
      name,
      path,
      context: "Skipped due to the API's rate limitation."
    };
  }
}
