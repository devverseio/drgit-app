import { generateText } from 'ai';
import { Context } from 'probot';
import { toneDescription } from '~common/consts';
import { Config } from '~common/types';
import { aiConfig } from '~configs';
import { AppService, CommentService, ConfigService, OpenAiService, TemplateService } from '~services';
import { chatCommentTemplate, chatPromptTemplate, chatSystemTemplate } from '~templates';
import { RateLimitedQueue } from '~utils';

export class IssueChatHandler {
  private context!: Context<'issue_comment'>;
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

    await this.commentService.createIssueComment(this.context, replyContent);
  }

  private shouldSkip(): boolean {
    return (
      !this.config.chat.enabled.issues ||
      this.shouldSkipForBot() ||
      this.shouldSkipForMention() ||
      this.shouldSkipForLabels() ||
      this.shouldSkipForTitles() ||
      this.shouldSkipForClosedIssues() ||
      this.shouldSkipForLockedIssues() ||
      this.shouldSkipForDraftIssues() ||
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

  private shouldSkipForLabels(): boolean {
    const { labels } = this.context.payload.issue;

    return this.config.chat.ignore.issues.label.some((ignored) =>
      labels.some((label) => label.name.toLowerCase().includes(ignored.toLowerCase()))
    );
  }

  private shouldSkipForTitles(): boolean {
    const { title } = this.context.payload.issue;

    return this.config.chat.ignore.issues.title.some((ignored) => title.toLowerCase().includes(ignored.toLowerCase()));
  }

  private shouldSkipForBot(): boolean {
    const { comment } = this.context.payload;
    const slug = this.appService.getBotSlug();

    return comment.user.login === slug;
  }

  private shouldSkipForClosedIssues(): boolean {
    const { state } = this.context.payload.issue;

    return this.config.chat['stop-on'].issues.closed && state === 'closed';
  }

  private shouldSkipForDraftIssues(): boolean {
    const { draft } = this.context.payload.issue;

    return this.config.chat['stop-on'].issues.draft && !!draft;
  }

  private shouldSkipForLockedIssues(): boolean {
    const { locked } = this.context.payload.issue;

    return this.config.chat['stop-on'].issues.locked && locked;
  }

  private shouldSkipUser(): boolean {
    const { comment } = this.context.payload;
    const { always, never } = this.config.chat.allow.issues;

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
          // TODO Should make a context of all issue comments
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
