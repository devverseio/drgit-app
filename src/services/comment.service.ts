import { Context, Probot } from 'probot';

export class CommentService {
  constructor(private app: Probot) {}

  async createComment(context: Context<'pull_request'>, issueBody: string) {
    await context.octokit.issues.createComment({
      owner: context.payload.repository.owner.login,
      repo: context.payload.repository.name,
      issue_number: context.payload.pull_request.number,
      body: issueBody
    });
  }

  async createReview(context: Context<'pull_request'>, reviewBody: string, path: string, pos: number) {
    const commit_id = context.payload.pull_request.head.sha;

    await context.octokit.pulls.createReviewComment({
      owner: context.payload.repository.owner.login,
      repo: context.payload.repository.name,
      pull_number: context.payload.pull_request.number,
      body: reviewBody,
      path: path,
      position: pos,
      commit_id: commit_id
    });
  }
}
