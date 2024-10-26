import { Context, Probot } from 'probot';

export class CommentService {
  constructor(private app: Probot) {}

  async createComment(context: Context<'pull_request'>, comment: string) {
    await context.octokit.issues.createComment({
      owner: context.payload.repository.owner.login,
      repo: context.payload.repository.name,
      issue_number: context.payload.pull_request.number,
      body: comment
    });
  }

  async createReview(context: Context<'pull_request'>, comment: string, path: string, position: number) {
    const commitId = context.payload.pull_request.head.sha;

    await context.octokit.pulls.createReviewComment({
      owner: context.payload.repository.owner.login,
      repo: context.payload.repository.name,
      pull_number: context.payload.pull_request.number,
      body: comment,
      path: path,
      position,
      commit_id: commitId
    });
  }
}
