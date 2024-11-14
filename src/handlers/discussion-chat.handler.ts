import { generateText } from 'ai';
import { Context } from 'probot';
import { toneDescription } from '~common/consts';
import { Config } from '~common/types';
import { aiConfig } from '~configs';
import {
  AppService,
  ConfigService,
  GitHubService,
  OpenAiService,
  RateLimitedQueueService,
  TemplateService
} from '~services';
import { chatCommentTemplate, chatPromptTemplate, chatSystemTemplate } from '~templates';

export class DiscussionChatHandler {
  private context!: Context<'discussion_comment'>;
  private config!: Config;

  constructor(
    private readonly configService: ConfigService,
    private readonly openAiService: OpenAiService,
    private readonly appService: AppService,
    private readonly queueService: RateLimitedQueueService
  ) {}

  async handle(context: Context<'discussion_comment'>): Promise<void> {
    this.context = context;

    const [apiKey, config] = await Promise.all([
      this.configService.getApiKey(this.context),
      this.configService.getConfig(this.context)]);

    this.config = config;

    if (this.shouldSkip()) {
      return;
    }

    const replyContent = await this.generateReplyContent(apiKey);

    await GitHubService.createDiscussionComment(this.context, replyContent);
  }

  private shouldSkip(): boolean {
    const skipChecks: Array<() => boolean> = [
      (): boolean => !this.config.chat.enabled.discussions,
      (): boolean => this.shouldSkipBots(),
      (): boolean => this.shouldSkipIfNotMentioned(),
      (): boolean => this.shouldSkipIfCategoryIgnored(),
      (): boolean => this.shouldSkipIfTitlesIgnored(),
      (): boolean => this.shouldSkipIfClosed(),
      (): boolean => this.shouldSkipIfLocked(),
      (): boolean => this.shouldSkipUsers()
    ];

    return skipChecks.some((check) => check());
  }

  private shouldSkipIfNotMentioned(): boolean {
    const { comment } = this.context.payload;
    const slug = this.appService.getAppSlug();

    return !this.config.chat.auto && !comment.body.includes(`@${slug}`);
  }

  private shouldSkipIfCategoryIgnored(): boolean {
    const { category } = this.context.payload.discussion;

    return this.config.chat.ignore.discussions.category.some((ignored) =>
      category.slug.toLowerCase().includes(ignored)
    );
  }

  private shouldSkipIfTitlesIgnored(): boolean {
    const { title } = this.context.payload.discussion;

    return this.config.chat.ignore.discussions.title.some((ignored) =>
      title.toLowerCase().includes(ignored.toLowerCase())
    );
  }

  private shouldSkipBots(): boolean {
    const { comment } = this.context.payload;
    const slug = this.appService.getBotSlug();

    return comment.user.login === slug;
  }

  private shouldSkipIfLocked(): boolean {
    const { locked } = this.context.payload.discussion;

    return this.config.chat['stop-on'].discussions.locked && locked;
  }

  private shouldSkipIfClosed(): boolean {
    const { state } = this.context.payload.discussion;

    return this.config.chat['stop-on'].discussions.closed && state !== 'open';
  }

  private shouldSkipUsers(): boolean {
    const { comment } = this.context.payload;
    const { always, never } = this.config.chat.allow.discussions;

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

  private async generateReplyContent(apiKey: string): Promise<string> {
    const { comment } = this.context.payload;
    const openAiProvider = this.openAiService.createProvider(apiKey);

    const replyMessage = await this.queueService.schedule(() =>
      generateText({
        system: TemplateService.render(chatSystemTemplate, {
          // TODO Should make a context of all discussion comments
          context: comment.body,
          tone: toneDescription[this.config.chat.tone],
          language: this.config.language
        }),
        model: openAiProvider(aiConfig.models.inlineChat),
        prompt: TemplateService.render(chatPromptTemplate, {
          username: comment.user.login,
          body: comment.body
        })
      })
    );

    return TemplateService.render(chatCommentTemplate, { response: replyMessage.text });
  }
}
