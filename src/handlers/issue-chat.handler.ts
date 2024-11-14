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

export class IssueChatHandler {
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

    const [apiKey, config] = await Promise.all([
      this.configService.getApiKey(this.context),
      this.configService.getConfig(this.context)]);

    this.config = config;

    if (this.shouldSkip()) {
      return;
    }

    const replyContent = await this.generateReplyContent(apiKey);

    await GitHubService.createIssueComment(this.context, replyContent);
  }

  private shouldSkip(): boolean {
    const skipChecks = [
      (): boolean => !this.config.chat.enabled.issues,
      (): boolean => this.shouldSkipForBot(),
      (): boolean => this.shouldSkipForMention(),
      (): boolean => this.shouldSkipForLabels(),
      (): boolean => this.shouldSkipForTitles(),
      (): boolean => this.shouldSkipForClosedIssues(),
      (): boolean => this.shouldSkipForLockedIssues(),
      (): boolean => this.shouldSkipForDraftIssues(),
      (): boolean => this.shouldSkipUser()
    ];

    return skipChecks.some((check) => check());
  }

  private shouldSkipForMention(): boolean {
    const { comment } = this.context.payload;
    const slug = this.appService.getAppSlug();

    return !this.config.chat.auto && !comment.body.includes(`@${slug}`);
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
          // TODO Should make a context of all issue comments
          context: comment.body,
          tone: toneDescription[this.config.chat.tone],
          language: this.config.language
        }),
        model: openAiProvider(aiConfig.models.chat),
        prompt: TemplateService.render(chatPromptTemplate, { username: comment.user.login, body: comment.body })
      })
    );

    return TemplateService.render(chatCommentTemplate, { response: replyMessage.text });
  }
}
