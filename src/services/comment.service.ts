import { RestEndpointMethodTypes } from '@octokit/plugin-rest-endpoint-methods';
import { PullRequestReviewComment } from '@octokit/webhooks-types';
import { Context } from 'probot';
import { AddDiscussionCommentResponse, FileContent } from '~common/types';
import { appConfig } from '~configs';
import { GetFileContentError } from '~errors';
import { addDiscussionCommentGraphql } from '~graphql';
import { decodeBase64ToText } from '~helpers';

export class GitHubService {
  private static instance: GitHubService;

  private constructor() {}

  public static getInstance(): GitHubService {
    if (!GitHubService.instance) {
      GitHubService.instance = new GitHubService();
    }

    return GitHubService.instance;
  }

  getGitHubRepoVariable(
    variableName: string,
    context: Context<'pull_request'>
  ): Promise<RestEndpointMethodTypes['actions']['getRepoVariable']['response']> {
    const { octokit, payload } = context;

    return octokit.actions.getRepoVariable({
      owner: payload.repository.owner.login,
      repo: payload.repository.name,
      name: variableName
    });
  }

  getFileFromRepo(
    owner: string,
    repo: string,
    context: Context<'pull_request'>
  ): Promise<RestEndpointMethodTypes['repos']['getContent']['response']> {
    const { octokit } = context;

    return octokit.repos.getContent({
      owner: owner,
      repo: repo,
      path: appConfig.configFileName
    });
  }

  async getPullRequestFilesContent(context: Context<'pull_request'>): Promise<FileContent[]> {
    try {
      const { owner, name } = context.payload.repository;
      const { sha } = context.payload.pull_request.head;

      const files = await context.octokit.pulls.listFiles({
        owner: owner.login,
        repo: name,
        pull_number: context.payload.pull_request.number
      });

      const filePromises = files.data.map(async (file) => {
        const content = await context.octokit.repos.getContent({
          owner: owner.login,
          repo: name,
          path: file.filename,
          ref: sha
        });

        if (content.data && 'content' in content.data) {
          const fileContent: FileContent = {
            content: decodeBase64ToText(content.data.content),
            name: file.filename,
            path: file.raw_url
          };

          return fileContent;
        }

        return null;
      });

      const contents = (await Promise.all(filePromises)).filter(Boolean) as FileContent[];

      return contents;
    } catch {
      throw new GetFileContentError();
    }
  }

  getReviewComment(
    context: Context<'pull_request_review_comment'>,
    commentId: number
  ): Promise<RestEndpointMethodTypes['pulls']['getReviewComment']['response']> {
    const {
      repository: { owner, name }
    } = context.payload;

    return context.octokit.pulls.getReviewComment({
      owner: owner.login,
      repo: name,
      comment_id: commentId!
    });
  }

  createComment(
    context: Context<'pull_request'>,
    body: string
  ): Promise<RestEndpointMethodTypes['issues']['createComment']['response']> {
    const {
      octokit,
      payload: { repository, pull_request }
    } = context;

    return octokit.issues.createComment({
      owner: repository.owner.login,
      repo: repository.name,
      issue_number: pull_request.number,
      body
    });
  }

  createReviewComment(
    context: Context<'pull_request'>,
    body: string,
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
      body,
      path,
      position,
      commit_id: pull_request.head.sha
    });
  }

  async createPullRequestReviewComment(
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

  async createIssueComment(
    context: Context<'issue_comment'>,
    body: string
  ): Promise<RestEndpointMethodTypes['issues']['createComment']['response']> {
    const {
      octokit,
      payload: { repository, issue }
    } = context;

    return octokit.issues.createComment({
      owner: repository.owner.login,
      repo: repository.name,
      issue_number: issue.number,
      body
    });
  }

  async createDiscussionComment(
    context: Context<'discussion_comment'>,
    body: string
  ): Promise<AddDiscussionCommentResponse['addDiscussionComment']['comment']> {
    const {
      octokit,
      payload: { discussion }
    } = context;
    const discussionId = discussion.node_id;

    const response = await octokit.graphql<AddDiscussionCommentResponse>(addDiscussionCommentGraphql, {
      discussionId,
      body
    });

    return response.addDiscussionComment.comment;
  }

  async updateComment(
    context: Context<'pull_request'>,
    commentId: number,
    body: string
  ): Promise<RestEndpointMethodTypes['issues']['updateComment']['response']> {
    const {
      octokit,
      payload: { repository }
    } = context;

    return octokit.issues.updateComment({
      owner: repository.owner.login,
      repo: repository.name,
      comment_id: commentId,
      body
    });
  }
}
