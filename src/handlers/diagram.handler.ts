import { RestEndpointMethodTypes } from '@octokit/plugin-rest-endpoint-methods';
import { generateText } from 'ai';
import { Context } from 'probot';
import { Severity } from '~common/enums';
import { Handler } from '~common/interfaces';
import { Config, FileContent } from '~common/types';
import { aiConfig, appConfig } from '~configs';
import { SystemError } from '~errors';
import { CacheService, GitHubService, OpenAiService, QueueService, TemplateService } from '~services';
import { diagramCommentTemplate, diagramPromptTemplate, diagramSystemTemplate } from '~templates';
import { DiagramSkipConditions } from '~utils';

export class DiagramHandler implements Handler<'pull_request'> {
  constructor(
    private readonly openAiService: OpenAiService,
    private readonly cacheService: CacheService,
    private readonly queueService: QueueService
  ) {}

  async handle(context: Context<'pull_request'>, apiKey: string, config: Config): Promise<void> {
    const shouldSkip = await new DiagramSkipConditions(context, config, this.cacheService, apiKey).shouldSkip();

    if (shouldSkip) {
      return;
    }

    const fileContents = await this.queueService.schedule(() => GitHubService.getPullRequestFilesContent(context));
    const diagram = await this.generateDiagram(apiKey, fileContents);
    const existingComment = await this.findExistingComment(context);

    if (existingComment?.id) {
      await this.queueService.schedule(() => GitHubService.updateComment(context, existingComment.id, diagram));
    } else {
      const commentBody = TemplateService.render(diagramCommentTemplate, {
        diagram,
        editedAt: new Date().toUTCString(),
        commentType: appConfig.metadata.diagram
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

    return comments.find((comment) => comment.body?.includes(appConfig.metadata.diagram));
  }

  private async generateDiagram(apiKey: string, fileContents: FileContent[]): Promise<string> {
    try {
      const result = await this.queueService.schedule(() =>
        generateText({
          topP: aiConfig.topP.diagram,
          model: this.openAiService.getModel(aiConfig.model.diagram, apiKey),
          system: TemplateService.render(diagramSystemTemplate),
          prompt: TemplateService.render(diagramPromptTemplate, { context: JSON.stringify(fileContents) })
        })
      );

      return result.text;
    } catch (error) {
      throw new SystemError('Failed to generate diagram', Severity.ERROR, error);
    }
  }
}
