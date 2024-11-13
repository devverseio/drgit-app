import { RestEndpointMethodTypes } from '@octokit/plugin-rest-endpoint-methods';
import { PullRequestReviewComment } from '@octokit/webhooks-types';
import { Context } from 'probot';
import { addDiscussionCommentGraphql } from '~graphql';

interface AddDiscussionCommentResponse {
  addDiscussionComment: {
    comment: {
      id: string;
      body: string;
    };
  };
}

export class CommentService {
  constructor() {}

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
