import { generateText } from 'ai';
import { Context } from 'probot';
import { TemplateReplacement } from '~common/types';
import { CommentService, ConfigService, OpenAiService, TemplateService } from '~services';
import { replyForReviewComment } from '~templates';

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

    // TODO Figure out how to get the bot name
    const app = await context.octokit.apps.getAuthenticated();

    if (comment.in_reply_to_id && comment.user.node_id !== app.data.node_id) {
      console.log('New Comment:', comment);
      console.log('Pull Number:', context.payload.pull_request.number, 'Comment ID:', comment.id);
      console.log('USER: ', comment.user);

      const parentComment = await context.octokit.pulls.getReviewComment({
        owner: context.payload.repository.owner.login,
        repo: context.payload.repository.name,
        comment_id: comment.in_reply_to_id
      });

      console.log('Parent Comment Body:', parentComment.data.body);

      const openAiProvider = this.openAiService.createProvider(apiKey);
      const replyMessage = await generateText({
        // topP: appConfig.openAi.topP,
        system: `This is Dr. GitHub's Conversational Chat with you. Ask whatever you want regarding the context given by Dr. GitHub: 
        ${parentComment.data.body}
        
        output format(reply in proper markdown format):
        @<username>,
        <message>
        `,
        model: openAiProvider(config.openAiModel),
        prompt: `username:${comment.user.login}, question by the user: ${comment.body}`
      });

      const replacement: TemplateReplacement = { response: replyMessage.text };

      const body = this.templateService.render(replyForReviewComment, replacement);

      await this.commentService.createReplyForReview(context, body, comment);
    }
  }
}
