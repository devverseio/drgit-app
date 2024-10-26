import { Context } from 'probot';

export class CommentService {
  constructor() {}

  async createComment(context: Context<'pull_request'>, comment: string) {
    const { octokit, payload } = context;

    await octokit.issues.createComment({
      owner: payload.repository.owner.login,
      repo: payload.repository.name,
      issue_number: payload.pull_request.number,
      body: comment
    });
  }

  async createReview(context: Context<'pull_request'>, comment: string, path: string, position: number) {
    const { octokit, payload } = context;

    await octokit.pulls.createReviewComment({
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
