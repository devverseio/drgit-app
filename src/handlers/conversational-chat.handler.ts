import { generateText } from 'ai';
import { Context } from 'probot';
import { TemplateReplacement } from '~common/types';
import { CommentService, ConfigService, OpenAiService, TemplateService } from '~services';
import { replyForReviewComment, replyForReviewPrompt, replyForReviewSystem } from '~templates';

export class ConversationalChatHandler {
  constructor(
    private commentService: CommentService,
    private configService: ConfigService,
    private templateService: TemplateService,
    private openAiService: OpenAiService
  ) {}

  async handle(context: Context<'pull_request_review_comment'>): Promise<void> {
    const [apiKey, config] = await Promise.all([
      this.configService.getApiKey(context),
      this.configService.getConfig(context)]);

    const { comment } = context.payload;

    const app = await context.octokit.apps.getAuthenticated();

    if (comment.in_reply_to_id && comment.user.node_id !== app.data.node_id) {
      const parentComment = await context.octokit.pulls.getReviewComment({
        owner: context.payload.repository.owner.login,
        repo: context.payload.repository.name,
        comment_id: comment.in_reply_to_id
      });

      const systemReplacement: TemplateReplacement = { body: parentComment.data.body };
      const system = this.templateService.render(replyForReviewSystem, systemReplacement);

      const promptReplacement: TemplateReplacement = { username: comment.user.login, body: comment.body };
      const prompt = this.templateService.render(replyForReviewPrompt, promptReplacement);

      const openAiProvider = this.openAiService.createProvider(apiKey);
      const replyMessage = await generateText({
        // topP: appConfig.openAi.topP,
        system,
        model: openAiProvider(config.openAiModel),
        prompt
      });

      const replacement: TemplateReplacement = { response: replyMessage.text };

      const body = this.templateService.render(replyForReviewComment, replacement);

      await this.commentService.createReplyForReview(context, body, comment);
    }
  }
}
