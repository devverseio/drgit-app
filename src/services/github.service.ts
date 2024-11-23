import { RestEndpointMethodTypes } from '@octokit/plugin-rest-endpoint-methods';
import { OctokitResponse } from '@octokit/types';
import { Context } from 'probot';
import { Severity } from '~common/enums';
import { AddDiscussionCommentResponse, FileContent } from '~common/types';
import { SystemError } from '~errors';
import { addDiscussionCommentGraphql } from '~graphql';
import { decodeBase64ToText } from '~helpers';
import { systemLogger } from '~loggers';

type SafeRequestCallback<T> = () => Promise<T>;

export class GitHubService {
  private static async safeRequest<T>(
    context: Context<'pull_request'>,
    operation: string,
    callback: SafeRequestCallback<T>
  ): Promise<T> {
    try {
      return await callback();
    } catch (error) {
      const { owner, name } = context.payload.repository;

      systemLogger.error(new SystemError(`${operation} failed for ${owner}/${name}`, Severity.ERROR, error));

      throw error;
    }
  }

  static getGitHubRepoVariable(
    variableName: string,
    context: Context<'pull_request'>
  ): Promise<RestEndpointMethodTypes['actions']['getRepoVariable']['response']> {
    const { octokit, payload } = context;

    return this.safeRequest(context, 'get repository variable', () =>
      octokit.actions.getRepoVariable({
        owner: payload.repository.owner.login,
        repo: payload.repository.name,
        name: variableName
      })
    );
  }

  static listFiles(
    context: Context<'pull_request'>
  ): Promise<RestEndpointMethodTypes['pulls']['listFiles']['response']> {
    const { owner, name } = context.payload.repository;
    const pullRequestNumber = context.payload.pull_request.number;

    return context.octokit.pulls.listFiles({
      owner: owner.login,
      repo: name,
      pull_number: pullRequestNumber
    });
  }

  static getAuthenticated(context: Context): Promise<RestEndpointMethodTypes['apps']['getAuthenticated']['response']> {
    return context.octokit.apps.getAuthenticated();
  }

  static paginateListComments(
    context: Context<'pull_request'>
  ): Promise<RestEndpointMethodTypes['issues']['listComments']['response']['data']> {
    const {
      octokit,
      payload: { repository, pull_request }
    } = context;

    return octokit.paginate(octokit.issues.listComments, {
      owner: repository.owner.login,
      repo: repository.name,
      issue_number: pull_request.number
    });
  }

  static async getContributors(
    context: Context<'pull_request'>
  ): Promise<RestEndpointMethodTypes['repos']['listContributors']['response']['data']> {
    const { owner, name } = context.payload.repository;

    return this.safeRequest(context, 'get contributors', async () => {
      const { data } = await context.octokit.rest.repos.listContributors({
        owner: owner.login,
        repo: name
      });

      return data;
    });
  }

  static getFileFromRepo(
    context: Context<'pull_request'>,
    branch: string,
    path: string
  ): Promise<RestEndpointMethodTypes['repos']['getContent']['response']> {
    const { owner, name } = context.payload.repository;

    return this.safeRequest(context, 'get file from repository', () =>
      context.octokit.repos.getContent({
        owner: owner.login,
        repo: name,
        ref: branch,
        path
      })
    );
  }

  static async getPullRequestFilesContent(context: Context<'pull_request'>): Promise<FileContent[]> {
    const { owner, name } = context.payload.repository;
    const { sha } = context.payload.pull_request.head;

    return this.safeRequest(context, 'get pull request files content', async () => {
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
    });
  }

  static getReviewComment(
    context: Context<'pull_request_review_comment'>,
    commentId: number
  ): Promise<RestEndpointMethodTypes['pulls']['getReviewComment']['response']> {
    const {
      repository: { owner, name }
    } = context.payload;

    return this.safeRequest(context, 'get review comment', () =>
      context.octokit.pulls.getReviewComment({
        owner: owner.login,
        repo: name,
        comment_id: commentId!
      })
    );
  }

  static createComment(
    context: Context<'pull_request'>,
    body: string
  ): Promise<RestEndpointMethodTypes['issues']['createComment']['response']> {
    const {
      octokit,
      payload: { repository, pull_request }
    } = context;

    return this.safeRequest(context, 'create comment', () =>
      octokit.issues.createComment({
        owner: repository.owner.login,
        repo: repository.name,
        issue_number: pull_request.number,
        body
      })
    );
  }

  static get<T>(context: Context, url: string): Promise<OctokitResponse<T, number>> {
    return this.safeRequest(context, 'get', () => context.octokit.request(`GET ${url}`));
  }

  static createInlineReviewComment(
    context: Context<'pull_request'>,
    body: string,
    path: string,
    position: number
  ): Promise<RestEndpointMethodTypes['pulls']['createReviewComment']['response']> {
    const {
      octokit,
      payload: { repository, pull_request }
    } = context;

    return this.safeRequest(context, 'create inline review comment', () =>
      octokit.pulls.createReviewComment({
        owner: repository.owner.login,
        repo: repository.name,
        pull_number: pull_request.number,
        body,
        path,
        position,
        commit_id: pull_request.head.sha
      })
    );
  }

  static createPullRequestReviewComment(
    context: Context<'pull_request_review_comment'>,
    body: string
  ): Promise<RestEndpointMethodTypes['pulls']['createReplyForReviewComment']['response']> {
    const {
      octokit,
      payload: { repository, pull_request, comment }
    } = context;

    return this.safeRequest(context, 'create pull request review comment', () =>
      octokit.pulls.createReplyForReviewComment({
        owner: repository.owner.login,
        repo: repository.name,
        pull_number: pull_request.number,
        comment_id: comment.id,
        body
      })
    );
  }

  static createIssueComment(
    context: Context<'issue_comment'>,
    body: string
  ): Promise<RestEndpointMethodTypes['issues']['createComment']['response']> {
    const {
      octokit,
      payload: { repository, issue }
    } = context;

    return this.safeRequest(context, 'create issue comment', () =>
      octokit.issues.createComment({
        owner: repository.owner.login,
        repo: repository.name,
        issue_number: issue.number,
        body
      })
    );
  }

  static async createDiscussionComment(
    context: Context<'discussion_comment'>,
    body: string
  ): Promise<AddDiscussionCommentResponse['addDiscussionComment']['comment']> {
    const {
      octokit,
      payload: {
        discussion: { node_id: discussionId }
      }
    } = context;

    return this.safeRequest(context, 'create discussion comment', async () => {
      const response = await octokit.graphql<AddDiscussionCommentResponse>(addDiscussionCommentGraphql, {
        discussionId,
        body
      });

      return response.addDiscussionComment.comment;
    });
  }

  static updateComment(
    context: Context<'pull_request'>,
    commentId: number,
    body: string
  ): Promise<RestEndpointMethodTypes['issues']['updateComment']['response']> {
    const {
      octokit,
      payload: { repository }
    } = context;

    return this.safeRequest(context, 'update comment', () =>
      octokit.issues.updateComment({
        owner: repository.owner.login,
        repo: repository.name,
        comment_id: commentId,
        body
      })
    );
  }
}
