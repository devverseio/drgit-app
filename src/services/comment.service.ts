import { RestEndpointMethodTypes } from '@octokit/plugin-rest-endpoint-methods';
import { PullRequestReviewComment } from '@octokit/webhooks-types';
import { Context } from 'probot';

export class CommentService {
  constructor() {}

  createComment(
    context: Context<'pull_request'>,
    comment: string
  ): Promise<RestEndpointMethodTypes['issues']['createComment']['response']> {
    const { octokit, payload } = context;

    return octokit.issues.createComment({
      owner: payload.repository.owner.login,
      repo: payload.repository.name,
      issue_number: payload.pull_request.number,
      body: comment
    });
  }

  createReview(
    context: Context<'pull_request'>,
    comment: string,
    path: string,
    position: number
  ): Promise<RestEndpointMethodTypes['pulls']['createReviewComment']['response']> {
    const { octokit, payload } = context;

    return octokit.pulls.createReviewComment({
      owner: payload.repository.owner.login,
      repo: payload.repository.name,
      pull_number: payload.pull_request.number,
      body: comment,
      path,
      position,
      commit_id: payload.pull_request.head.sha
    });
  }

  async createReplyForReview(
    context: Context<'pull_request_review_comment'>,
    body: string,
    comment: PullRequestReviewComment
  ): Promise<RestEndpointMethodTypes['pulls']['createReplyForReviewComment']['response']> {
    const { octokit, payload } = context;
    const { id } = comment;

    return octokit.pulls.createReplyForReviewComment({
      owner: payload.repository.owner.login,
      repo: payload.repository.name,
      pull_number: payload.pull_request.number,
      comment_id: id,
      body
    });
  }
}
