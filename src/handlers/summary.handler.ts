import { RestEndpointMethodTypes } from '@octokit/plugin-rest-endpoint-methods';
import { generateObject, generateText } from 'ai';
import { Context } from 'probot';
import { z } from 'zod';
import { toneDescription } from '~common/consts';
import { Severity } from '~common/enums';
import { Config, FileContent, SummaryFileContext } from '~common/types';
import { aiConfig } from '~configs';
import { GenerateReportError } from '~errors';
import { calculateContentTokens, isTextContent } from '~helpers';
import { CacheService, GitHubService, OpenAiService, RateLimitedQueueService, TemplateService } from '~services';
import {
  summaryCommentTemplate,
  summaryCreatePromptTemplate,
  summarySystemTemplate,
  summaryUpdatePromptTemplate
} from '~templates';
import { SummarySkipConditions } from '~utils';
import { BaseHandler } from './base.handler';

export class SummaryHandler extends BaseHandler<'pull_request'> {
  constructor(
    private readonly openAiService: OpenAiService,
    private readonly queueService: RateLimitedQueueService,
    private readonly cacheService: CacheService
  ) {
    super();
  }

  async handle(context: Context<'pull_request'>, apiKey: string, config: Config): Promise<void> {
    try {
      const shouldSkip = await new SummarySkipConditions(context, config, this.cacheService, apiKey).shouldSkip();

      if (shouldSkip) {
        return;
      }

      const fileContents = await GitHubService.getPullRequestFilesContent(context);
      const summaryFileContexts = await this.generateFileContexts(apiKey, fileContents);
      const existingSummaryComment = await this.findExistingSummaryComment(context);
      const summary = await this.generateSummary(apiKey, config, summaryFileContexts, existingSummaryComment?.body);

      if (existingSummaryComment?.id) {
        await GitHubService.updateComment(context, existingSummaryComment.id, summary);
      } else {
        const summaryCommentBody = TemplateService.render(summaryCommentTemplate, {
          summary,
          updatedAt: new Date().toUTCString()
        });

        await GitHubService.createComment(context, summaryCommentBody);
      }
    } catch (error) {
      this.handleError(error, config, context.payload.repository.html_url);
    }
  }

  private async findExistingSummaryComment(
    context: Context<'pull_request'>
  ): Promise<RestEndpointMethodTypes['issues']['listComments']['response']['data'][number] | undefined> {
    const {
      octokit,
      payload: { repository, pull_request }
    } = context;

    const { data: comments } = await octokit.issues.listComments({
      owner: repository.owner.login,
      repo: repository.name,
      issue_number: pull_request.number
    });

    // FIX This should be handled automatically or use a better way to detect
    return comments.find((comment) => comment.body?.includes('## Summary by Dr. Git'));
  }

  private async generateFileContexts(apiKey: string, fileContents: FileContent[]): Promise<SummaryFileContext[]> {
    try {
      const filesContexts = Promise.all(
        fileContents
          .filter((file) => isTextContent(file.content))
          .map(async (file) => {
            const contentTpm = calculateContentTokens(file.content ?? '', aiConfig.models.summary);

            if (contentTpm > aiConfig.maxTpm) {
              return this.makeSkippedLargeFileContext(file);
            }

            return this.queueService.schedule(async () => {
              try {
                const result = await generateObject<SummaryFileContext>({
                  topP: aiConfig.summaryTopP,
                  model: this.openAiService.getModel(aiConfig.models.summary, apiKey),
                  system: `This is a Context Generator AI system which reads the content of the file and generates the context for the given file.`,
                  prompt: `Filename: ${file.name}\nPath: ${file.path}\nContent:\n${file.content}`,
                  schema: z.object({
                    name: z.string().describe('The name of the file'),
                    path: z.string().describe('The path of the file'),
                    context: z.string().describe('The context of the file')
                  })
                });
                return result.object;
              } catch {
                return this.makeSkippedLargeFileContext(file);
              }
            });
          })
      );

      return filesContexts;
    } catch (error) {
      throw new GenerateReportError('Failed to generate AI report', Severity.ERROR, error);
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
      const result = await generateText({
        topP: aiConfig.summaryTopP,
        model: this.openAiService.getModel(aiConfig.models.summary, apiKey),
        system: TemplateService.render(summarySystemTemplate, {
          tone: toneDescription[config.summary.tone],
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
      });

      return result.text;
    } catch {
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
