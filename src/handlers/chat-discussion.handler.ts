import { generateText } from 'ai';
import { Context } from 'probot';
import { toneDescription } from '~common/consts';
import { Config } from '~common/types';
import { aiConfig } from '~configs';
import { AppService, CommentService, ConfigService, OpenAiService, TemplateService } from '~services';
import { chatCommentTemplate, chatPromptTemplate, chatSystemTemplate } from '~templates';
import { RateLimitedQueue } from '~utils';

export class ChatDiscussionHandler {
  private context!: Context<'discussion_comment'>;
  private config!: Config;
  private queue: RateLimitedQueue;

  constructor(
    private commentService: CommentService,
    private configService: ConfigService,
    private templateService: TemplateService,
    private openAiService: OpenAiService,
    private appService: AppService
  ) {
    this.queue = new RateLimitedQueue();
  }

  async handle(context: typeof this.context): Promise<void> {
    this.context = context;

    const [apiKey, config] = await Promise.all([
      this.configService.getApiKey(this.context),
      this.configService.getConfig(this.context)]);

    this.config = config;

    if (this.shouldSkip()) {
      return;
    }

    const replyContent = await this.generateReplyContent(apiKey, aiConfig.model);

    await this.commentService.createDiscussionComment(this.context, replyContent);
  }

  private shouldSkip(): boolean {
    return (
      !this.config.chat.enabled.discussions ||
      this.shouldSkipForBot() ||
      this.shouldSkipForMention() ||
      this.shouldSkipForCategory() ||
      this.shouldSkipForTitles() ||
      this.shouldSkipForClosedDiscussions() ||
      this.shouldSkipForLockedDiscussions() ||
      this.shouldSkipUser()
    );
  }

  private shouldSkipForMention(): boolean {
    const { comment } = this.context.payload;
    const slug = this.appService.getAppSlug();

    if (this.config.chat.auto) {
      return false;
    }

    return !comment.body.includes(`@${slug}`);
  }

  private shouldSkipForCategory(): boolean {
    const { category } = this.context.payload.discussion;

    return this.config.chat.ignore.discussions.category.some((ignored) =>
      category.slug.toLowerCase().includes(ignored)
    );
  }

  private shouldSkipForTitles(): boolean {
    const { title } = this.context.payload.discussion;

    return this.config.chat.ignore.discussions.title.some((ignored) =>
      title.toLowerCase().includes(ignored.toLowerCase())
    );
  }

  private shouldSkipForBot(): boolean {
    const { comment } = this.context.payload;
    const slug = this.appService.getBotSlug();

    return comment.user.login === slug;
  }

  private shouldSkipForLockedDiscussions(): boolean {
    const { locked } = this.context.payload.discussion;

    return this.config.chat['stop-on'].discussions.locked && locked;
  }

  private shouldSkipForClosedDiscussions(): boolean {
    const { state } = this.context.payload.discussion;

    return this.config.chat['stop-on'].discussions.closed && state !== 'open';
  }

  private shouldSkipUser(): boolean {
    const { comment } = this.context.payload;
    const { always, never } = this.config.chat.allow.discussions;

    // Allow everyone if both lists are empty
    if (!always.length && !never.length) {
      return false;
    }

    const username = comment.user.login.toLowerCase();
    const isExcepted = never.some((n) => n.toLowerCase() === username);
    const isAllowed = always.some((n) => n.toLowerCase() === username);

    // Skip if user is excepted or not explicitly allowed
    return isExcepted || !isAllowed;
  }

  private async generateReplyContent(apiKey: string, model: string): Promise<string> {
    const { comment } = this.context.payload;
    const openAiProvider = this.openAiService.createProvider(apiKey);
    const replyMessage = await this.queue.schedule(() =>
      generateText({
        system: this.templateService.render(chatSystemTemplate, {
          // TODO Should make a context of all discussion comments
          context: comment.body,
          tone: toneDescription[this.config.chat.tone],
          language: this.config.language
        }),
        model: openAiProvider(model),
        prompt: this.templateService.render(chatPromptTemplate, { username: comment.user.login, body: comment.body })
      })
    );

    return this.templateService.render(chatCommentTemplate, { response: replyMessage.text });
  }
}
