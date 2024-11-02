import { createOpenAI } from '@ai-sdk/openai';
import { generateText } from 'ai';
import { Probot } from 'probot';
import { CodeReviewHandler } from '~handlers';
import { CommentService, ConfigService, OpenAiService, TemplateService } from '~services';

export default (app: Probot): void => {
  const commentService = new CommentService();
  const configService = new ConfigService();
  const templateService = new TemplateService();
  const openAiService = new OpenAiService();
  const codeReviewHandler = new CodeReviewHandler(commentService, configService, templateService, openAiService);

  app.on(
    [
      'pull_request.opened',
      'pull_request.synchronize',
      'pull_request.reopened', // TODO This should be removed for production
      'pull_request.labeled'
      // 'pull_request_review_comment.created'
    ],
    async (context) => {
      // const { owner, repo } = context.repo();
      // const pullNumber = context.payload.pull_request.number;

      // try {
      //   // Fetch all review comments for the pull request
      //   const { data: reviewComments } = await context.octokit.pulls.listReviewComments({
      //     owner,
      //     repo,
      //     pull_number: pullNumber
      //   });

      //   // Log or process each review comment
      //   // reviewComments.forEach((comment) => {
      //   //   console.log('Review Comment:', comment);
      //   //   // Additional processing logic for each comment
      //   // });

      //   // Construct a reply message using the handler
      // } catch (error) {
      //   console.error('Error fetching review comments:', error);
      // }
      await codeReviewHandler.handle(context);
    }
  );
  app.on('pull_request_review_comment.created', async (context) => {
    const newComment = context.payload.comment;

    const BOT_NAME = 'dr-github-pro[bot]';

    if (newComment.in_reply_to_id && newComment.user.login !== BOT_NAME) {
      console.log('New Comment:', newComment);
      console.log('Pull Number:', context.payload.pull_request.number, 'Comment ID:', newComment.id);
      console.log('USER: ', newComment.user);

      const parentComment = await context.octokit.pulls.getReviewComment({
        owner: context.payload.repository.owner.login,
        repo: context.payload.repository.name,
        comment_id: newComment.in_reply_to_id
      });

      console.log('Parent Comment Body:', parentComment.data.body);
      const openAiModel = createOpenAI({
        apiKey: process.env.OPENAI_API_KEY,
        compatibility: 'strict'
      })
      const replyMessage = await generateText({
        system: 'github',
        model: ,
        prompt: parentComment.data.body
      });

      await context.octokit.pulls.createReplyForReviewComment({
        owner: context.payload.repository.owner.login,
        repo: context.payload.repository.name,
        pull_number: context.payload.pull_request.number,
        comment_id: newComment.id,
        body: replyMessage
      });
    }
  });
};
