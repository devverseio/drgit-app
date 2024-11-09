import { RestEndpointMethodTypes } from '@octokit/plugin-rest-endpoint-methods';
import { PullRequestReviewComment } from '@octokit/webhooks-types';
import { generateText } from 'ai';
import { Context } from 'probot';
import { profileDescription, toneDescription } from '~common/consts';
import { Config, TemplateReplacement } from '~common/types';
import { AppService, CommentService, ConfigService, OpenAiService, TemplateService } from '~services';
import { chatCommentTemplate, chatPromptTemplate, chatSystemTemplate } from '~templates';

export class ChatHandler {
  private context!: Context<'pull_request_review_comment'>;
  private config!: Config;

  constructor(
    private commentService: CommentService,
    private configService: ConfigService,
    private templateService: TemplateService,
    private openAiService: OpenAiService,
    private appService: AppService
  ) {}

  async handle(context: Context<'pull_request_review_comment'>): Promise<void> {
    this.context = context;

    const [apiKey, config] = await Promise.all([
      this.configService.getApiKey(this.context),
      this.configService.getConfig(this.context)]);

    this.config = config;

    if (this.shouldSkip()) {
      return;
    }

    const replyMessage = await this.generateReplyMessage(apiKey, this.config.model);
    if (replyMessage) {
      await this.commentService.createReplyForReview(this.context, replyMessage, this.context.payload.comment);
    }
  }

  private shouldSkip(): boolean {
    const { comment } = this.context.payload;

    return (
      !this.config.chat.enabled ||
      !comment.in_reply_to_id ||
      this.shouldSkipForBot() ||
      this.shouldSkipForMention() ||
      this.shouldSkipForLabels() ||
      this.shouldSkipForTitles() ||
      this.shouldSkipForBranches() ||
      this.shouldSkipForClosedPullRequests() ||
      this.shouldSkipForLockedPullRequests() ||
      this.shouldSkipForMergedPullRequests()
    );
  }

  private shouldSkipForMention(): boolean {
    const { comment } = this.context.payload;
    const slug = this.appService.getAppSlug();

    if (!this.config.chat.forceMention) {
      return false;
    }

    return !comment.body.includes(`@${slug}`);
  }

  private shouldSkipForLabels(): boolean {
    const { labels } = this.context.payload.pull_request;

    return this.config.chat.ignore.label.some((ignored) => labels.some((label) => label.name.includes(ignored)));
  }

  private shouldSkipForTitles(): boolean {
    const { title } = this.context.payload.pull_request;

    return this.config.chat.ignore.title.some((ignored) => title.includes(ignored));
  }

  private shouldSkipForBranches(): boolean {
    const { ref } = this.context.payload.pull_request.head;

    return this.config.chat.ignore.branch.some((ignored) => ref.includes(ignored));
  }

  private shouldSkipForBot(): boolean {
    const { comment } = this.context.payload;
    const slug = this.appService.getBotSlug();

    return comment.user.login === slug;
  }

  private shouldSkipForClosedPullRequests(): boolean {
    const { state } = this.context.payload.pull_request;

    return this.config.chat.stopOn.closed && state === 'closed';
  }

  private shouldSkipForLockedPullRequests(): boolean {
    const { locked } = this.context.payload.pull_request;

    return this.config.chat.stopOn.locked && locked;
  }

  private shouldSkipForMergedPullRequests(): boolean {
    const { merged_at } = this.context.payload.pull_request;

    return this.config.chat.stopOn.merged && !!merged_at;
  }

  private async generateReplyMessage(apiKey: string, model: string): Promise<string | null> {
    const { comment } = this.context.payload;
    const parentComment = await this.fetchComment();

    return this.buildReplyContent(apiKey, model, parentComment.data.body, comment);
  }

  private async fetchComment(): Promise<RestEndpointMethodTypes['pulls']['getReviewComment']['response']> {
    const {
      comment,
      repository: { owner, name }
    } = this.context.payload;

    return this.context.octokit.pulls.getReviewComment({
      owner: owner.login,
      repo: name,
      comment_id: comment.in_reply_to_id!
    });
  }

  private async buildReplyContent(
    apiKey: string,
    model: string,
    parentCommentBody: string,
    comment: PullRequestReviewComment
  ): Promise<string> {
    const replacements: Record<'system' | 'prompt', TemplateReplacement> = {
      system: {
        context: parentCommentBody,
        tone: toneDescription[this.config.chat.tone],
        profile: profileDescription[this.config.chat.profile],
        language: this.config.language
      },
      prompt: { username: comment.user.login, body: comment.body }
    };

    const openAiProvider = this.openAiService.createProvider(apiKey);
    const replyMessage = await generateText({
      system: this.templateService.render(chatSystemTemplate, replacements.system),
      model: openAiProvider(model),
      prompt: this.templateService.render(chatPromptTemplate, replacements.prompt)
    });

    return this.templateService.render(chatCommentTemplate, { response: replyMessage.text });
  }
}
