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
    context: Context,
    operation: string,
    callback: SafeRequestCallback<T>
  ): Promise<T> {
    try {
      return await callback();
    } catch (error) {
      const { owner, repo } = context.repo();

      systemLogger.error(new SystemError(`${operation} failed for ${owner}/${repo}`, Severity.ERROR, error));

      throw error;
    }
  }

  static getCommit = (
    commitSha: string,
    context: Context
  ): Promise<RestEndpointMethodTypes['repos']['getCommit']['response']> => {
    const { owner, repo } = context.repo();

    return context.octokit.repos.getCommit({
      owner,
      repo,
      ref: commitSha
    });
  };

  static getGitHubRepoVariable(
    variableName: string,
    context: Context
  ): Promise<RestEndpointMethodTypes['actions']['getRepoVariable']['response']> {
    const { octokit } = context;
    const { owner, repo } = context.repo();

    return this.safeRequest(context, 'get repository variable', () =>
      octokit.actions.getRepoVariable({
        owner,
        repo,
        name: variableName
      })
    );
  }

  static async listFiles(context: Context): Promise<RestEndpointMethodTypes['pulls']['listFiles']['response']['data']> {
    const { owner, repo, pull_number } = context.pullRequest();

    const { data } = await context.octokit.pulls.listFiles({
      owner,
      repo,
      pull_number
    });

    return data;
  }

  static getAuthenticated(context: Context): Promise<RestEndpointMethodTypes['apps']['getAuthenticated']['response']> {
    return context.octokit.apps.getAuthenticated();
  }

  static getByUsername = async (
    username: string,
    context: Context
  ): Promise<RestEndpointMethodTypes['users']['getByUsername']['response']['data']> => {
    const { data } = await context.octokit.users.getByUsername({
      username
    });

    return data;
  };

  static paginateListComments(
    context: Context
  ): Promise<RestEndpointMethodTypes['issues']['listComments']['response']['data']> {
    const { issue_number, owner, repo } = context.issue();

    return context.octokit.paginate(context.octokit.issues.listComments, {
      owner,
      repo,
      issue_number
    });
  }

  static async getContributors(
    context: Context
  ): Promise<RestEndpointMethodTypes['repos']['listContributors']['response']['data']> {
    const { owner, repo } = context.repo();

    return this.safeRequest(context, 'get contributors', async () => {
      const { data } = await context.octokit.rest.repos.listContributors({
        owner,
        repo
      });

      return data;
    });
  }

  static getFileFromRepo(
    context: Context,
    branch: string,
    path: string
  ): Promise<RestEndpointMethodTypes['repos']['getContent']['response']> {
    const { owner, repo } = context.repo();

    return this.safeRequest(context, 'get file from repository', () =>
      context.octokit.repos.getContent({
        owner,
        repo,
        ref: branch,
        path
      })
    );
  }

  static async getPullRequestFilesContent(context: Context<'pull_request'>): Promise<FileContent[]> {
    const { owner, repo, pull_number } = context.pullRequest();
    const { sha } = context.payload.pull_request.head;

    return this.safeRequest(context, 'get pull request files content', async () => {
      const files = await context.octokit.pulls.listFiles({
        owner,
        repo,
        pull_number
      });

      const filePromises = files.data.map(async (file: RestEndpointMethodTypes['pulls']['listFiles']['response']['data'][number]) => {
        const content = await context.octokit.repos.getContent({
          owner,
          repo,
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
    context: Context,
    commentId: number
  ): Promise<RestEndpointMethodTypes['pulls']['getReviewComment']['response']> {
    const { owner, repo } = context.repo();

    return this.safeRequest(context, 'get review comment', () =>
      context.octokit.pulls.getReviewComment({
        owner,
        repo,
        comment_id: commentId!
      })
    );
  }

  static createComment(
    context: Context,
    body: string
  ): Promise<RestEndpointMethodTypes['issues']['createComment']['response']> {
    const { issue_number, owner, repo } = context.issue();

    return this.safeRequest(context, 'create comment', () =>
      context.octokit.issues.createComment({
        owner,
        repo,
        issue_number,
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
    startLine: number,
    endLine: number
  ): Promise<RestEndpointMethodTypes['pulls']['createReviewComment']['response']> {
    const {
      payload: { pull_request }
    } = context;
    const { pull_number, owner, repo } = context.pullRequest();

    return this.safeRequest(context, 'create inline review comment', () =>
      context.octokit.pulls.createReviewComment({
        owner,
        repo,
        pull_number,
        body,
        path,
        start_line: startLine,
        side: 'RIGHT',
        line: endLine,
        commit_id: pull_request.head.sha
      })
    );
  }

  static createPullRequestReviewComment(
    context: Context<'pull_request_review_comment'>,
    body: string
  ): Promise<RestEndpointMethodTypes['pulls']['createReplyForReviewComment']['response']> {
    const {
      payload: { comment }
    } = context;
    const { pull_number, owner, repo } = context.pullRequest();

    return this.safeRequest(context, 'create pull request review comment', () =>
      context.octokit.pulls.createReplyForReviewComment({
        owner,
        repo,
        pull_number,
        comment_id: comment.id,
        body
      })
    );
  }

  static createIssueComment(
    context: Context,
    body: string
  ): Promise<RestEndpointMethodTypes['issues']['createComment']['response']> {
    const { issue_number, owner, repo } = context.issue();

    return this.safeRequest(context, 'create issue comment', () =>
      context.octokit.issues.createComment({
        owner,
        repo,
        issue_number,
        body
      })
    );
  }

  static async createDiscussionComment(
    context: Context<'discussion_comment'>,
    body: string
  ): Promise<AddDiscussionCommentResponse['addDiscussionComment']['comment']> {
    const {
      payload: {
        discussion: { node_id: discussionId }
      }
    } = context;

    return this.safeRequest(context, 'create discussion comment', async () => {
      const response = await context.octokit.graphql<AddDiscussionCommentResponse>(addDiscussionCommentGraphql, {
        discussionId,
        body
      });

      return response.addDiscussionComment.comment;
    });
  }

  static updateComment(
    context: Context,
    commentId: number,
    body: string
  ): Promise<RestEndpointMethodTypes['issues']['updateComment']['response']> {
    const { owner, repo } = context.repo();

    return this.safeRequest(context, 'update comment', () =>
      context.octokit.issues.updateComment({
        owner,
        repo,
        comment_id: commentId,
        body
      })
    );
  }
}
