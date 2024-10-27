import { RestEndpointMethodTypes } from '@octokit/plugin-rest-endpoint-methods';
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
}
