import { Context, Probot } from 'probot';

export class CommentService {
  constructor(private app: Probot) {}

  async createComment({ octokit, payload }: Context<'pull_request'>, comment: string) {
    await octokit.issues.createComment({
      owner: payload.repository.owner.login,
      repo: payload.repository.name,
      issue_number: payload.pull_request.number,
      body: comment
    });
  }

  async createReview({ payload, octokit }: Context<'pull_request'>, comment: string, path: string, position: number) {
    const commitId = payload.pull_request.head.sha;

    await octokit.pulls.createReviewComment({
      owner: payload.repository.owner.login,
      repo: payload.repository.name,
      pull_number: payload.pull_request.number,
      body: comment,
      path: path,
      position,
      commit_id: commitId
    });
  }
}
