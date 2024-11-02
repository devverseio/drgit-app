import { generateText } from 'ai';
import { Context } from 'probot';
import { TemplateReplacement } from '~common/types';
import { appConfig } from '~configs';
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
    // const botname = app.data.slug + '[bot]'; // TODO: This should be used to check if the comment is from the bot

    if (!config.autoReply && !comment.body.startsWith('@dr-github-pro')) {
      return;
    }

    if (comment.in_reply_to_id && comment.user.login !== appConfig.github.botname) {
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
