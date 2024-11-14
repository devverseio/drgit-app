import { RestEndpointMethodTypes } from '@octokit/plugin-rest-endpoint-methods';
import { generateText } from 'ai';
import { Context } from 'probot';
import { toneDescription } from '~common/consts';
import { Config, TemplateReplacement } from '~common/types';
import { aiConfig } from '~configs';
import {
  AppService,
  ConfigService,
  GitHubService,
  OpenAiService,
  RateLimitedQueueService,
  TemplateService
} from '~services';
import {
  chatCommentTemplate,
  chatPromptTemplate,
  chatSystemTemplate,
  errorOccurredCommentTemplate,
  richErrorOccurredCommentTemplate
} from '~templates';

export class ChatHandler {
  private context!: Context<'issue_comment'>;
  private config!: Config;

  constructor(
    private readonly configService: ConfigService,
    private readonly openAiService: OpenAiService,
    private readonly appService: AppService,
    private readonly queueService: RateLimitedQueueService
  ) {}

  async handle(context: Context<'issue_comment'>): Promise<void> {
    this.context = context;

    try {
      this.config = await this.configService.getConfig(this.context);

      if (await this.shouldSkip()) {
        return;
      }

      const replyContent = await this.generateReplyContent();

      await GitHubService.createIssueComment(
        this.context,
        TemplateService.render(chatCommentTemplate, { response: replyContent })
      );
    } catch (error) {
      this.handleError(error);
    }
  }

  private async shouldSkip(): Promise<boolean> {
    const { issue } = this.context.payload;

    const skipChecks: Array<() => Promise<boolean>> = [
      (): Promise<boolean> =>
        Promise.resolve(
          !(issue.pull_request ? this.config.chat.enabled['pull-requests'] : this.config.chat.enabled.issues)
        ),
      (): Promise<boolean> => Promise.resolve(this.shouldSkipBots()),
      (): Promise<boolean> => Promise.resolve(this.shouldSkipIfNotMentioned()),
      (): Promise<boolean> => Promise.resolve(this.shouldSkipIfLabelsIgnored()),
      (): Promise<boolean> => Promise.resolve(this.shouldSkipIfTitlesIgnored()),
      (): Promise<boolean> => this.shouldSkipIfBranchesIgnored(),
      (): Promise<boolean> => Promise.resolve(this.shouldSkipIfClosed()),
      (): Promise<boolean> => Promise.resolve(this.shouldSkipIfLocked()),
      (): Promise<boolean> => Promise.resolve(this.shouldSkipIfDraft()),
      (): Promise<boolean> => this.shouldSkipIfMerged(),
      (): Promise<boolean> => Promise.resolve(this.shouldSkipUsers())
    ];

    const promises = await Promise.all(skipChecks);

    return promises.some((check) => check());
  }

  private async shouldSkipIfBranchesIgnored(): Promise<boolean> {
    const { issue } = this.context.payload;

    if (!issue.pull_request?.url) {
      return false;
    }

    const pullRequest = await GitHubService.get<RestEndpointMethodTypes['pulls']['get']['response']['data']>(
      this.context,
      issue.pull_request.url
    );

    return this.config.chat.ignore['pull-requests'].branch.some((ignored) =>
      pullRequest.data.head.ref.toLowerCase().includes(ignored.toLowerCase())
    );
  }

  private async shouldSkipIfMerged(): Promise<boolean> {
    const { issue } = this.context.payload;

    if (!issue.pull_request?.url) {
      return false;
    }

    const pullRequest = await GitHubService.get<RestEndpointMethodTypes['pulls']['get']['response']['data']>(
      this.context,
      issue.pull_request.url
    );

    return this.config.chat['stop-on']['pull-requests'].merged && pullRequest.data.merged;
  }

  private shouldSkipIfNotMentioned(): boolean {
    const { comment } = this.context.payload;
    const slug = this.appService.getAppSlug();

    return !this.config.chat.auto && !comment.body.includes(`@${slug}`);
  }

  private shouldSkipIfLabelsIgnored(): boolean {
    const { issue } = this.context.payload;

    return (issue.pull_request ? this.config.chat.ignore['pull-requests'] : this.config.chat.ignore.issues).label.some(
      (ignored) => issue.labels.some((label) => label.name.toLowerCase().includes(ignored.toLowerCase()))
    );
  }

  private shouldSkipIfTitlesIgnored(): boolean {
    const { issue } = this.context.payload;

    return (issue.pull_request ? this.config.chat.ignore['pull-requests'] : this.config.chat.ignore.issues).title.some(
      (ignored) => issue.title.toLowerCase().includes(ignored.toLowerCase())
    );
  }

  private shouldSkipBots(): boolean {
    return this.context.isBot;
  }

  private shouldSkipIfClosed(): boolean {
    const { issue } = this.context.payload;

    return (
      (issue.pull_request ? this.config.chat['stop-on']['pull-requests'] : this.config.chat['stop-on'].issues).closed &&
      issue.state === 'closed'
    );
  }

  private shouldSkipIfDraft(): boolean {
    const { issue } = this.context.payload;

    return (
      (issue.pull_request ? this.config.chat['stop-on']['pull-requests'] : this.config.chat['stop-on'].issues).draft &&
      !!issue.draft
    );
  }

  private shouldSkipIfLocked(): boolean {
    const { issue } = this.context.payload;

    return (
      (issue.pull_request ? this.config.chat['stop-on']['pull-requests'] : this.config.chat['stop-on'].issues).locked &&
      issue.locked
    );
  }

  private shouldSkipUsers(): boolean {
    const { comment, issue } = this.context.payload;
    const { always, never } = issue.pull_request
      ? this.config.chat.allow['pull-requests']
      : this.config.chat.allow.issues;

    // Allow everyone if both lists are empty
    if (!always.length && !never.length) {
      return false;
    }

    const username = comment.user.login.toLowerCase();

    // Skip if user is excepted or not explicitly allowed
    return (
      never.some((handle) => handle.toLowerCase() === username) ||
      !always.some((handle) => handle.toLowerCase() === username)
    );
  }

  private async generateReplyContent(): Promise<string> {
    const { comment } = this.context.payload;

    const replyMessage = await this.queueService.schedule(() =>
      generateText({
        system: TemplateService.render(chatSystemTemplate, {
          context: comment.body,
          tone: toneDescription[this.config.chat.tone],
          language: this.config.language
        }),
        model: this.openAiService.getModel(aiConfig.models.chat),
        prompt: TemplateService.render(chatPromptTemplate, { username: comment.user.login, body: comment.body })
      })
    );

    return replyMessage.text;
  }

  private async handleError(error: unknown): Promise<void> {
    if (error instanceof Error) {
      const replacement: TemplateReplacement = {
        name: error.name,
        message: error.message,
        stack: error.stack || 'No stack trace available'
      };
      await GitHubService.createComment(
        this.context,
        TemplateService.render(richErrorOccurredCommentTemplate, replacement)
      );
    } else {
      await GitHubService.createComment(this.context, TemplateService.render(errorOccurredCommentTemplate));
    }
  }
}
