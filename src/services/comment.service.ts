import { RestEndpointMethodTypes } from '@octokit/plugin-rest-endpoint-methods';
import { PullRequestReviewComment } from '@octokit/webhooks-types';
import { Context } from 'probot';

export class CommentService {
  constructor() {}

  createComment(
    context: Context<'pull_request'>,
    comment: string
  ): Promise<RestEndpointMethodTypes['issues']['createComment']['response']> {
    const {
      octokit,
      payload: { repository, pull_request }
    } = context;

    return octokit.issues.createComment({
      owner: repository.owner.login,
      repo: repository.name,
      issue_number: pull_request.number,
      body: comment
    });
  }

  createReview(
    context: Context<'pull_request'>,
    comment: string,
    path: string,
    position: number
  ): Promise<RestEndpointMethodTypes['pulls']['createReviewComment']['response']> {
    const {
      octokit,
      payload: { repository, pull_request }
    } = context;

    return octokit.pulls.createReviewComment({
      owner: repository.owner.login,
      repo: repository.name,
      pull_number: pull_request.number,
      body: comment,
      path,
      position,
      commit_id: pull_request.head.sha
    });
  }

  async createReplyForReview(
    context: Context<'pull_request_review_comment'>,
    body: string,
    comment: PullRequestReviewComment
  ): Promise<RestEndpointMethodTypes['pulls']['createReplyForReviewComment']['response']> {
    const {
      octokit,
      payload: { repository, pull_request }
    } = context;
    const { id } = comment;

    return octokit.pulls.createReplyForReviewComment({
      owner: repository.owner.login,
      repo: repository.name,
      pull_number: pull_request.number,
      comment_id: id,
      body
    });
  }
}
