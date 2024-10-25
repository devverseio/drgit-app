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
}
