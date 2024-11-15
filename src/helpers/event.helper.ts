import { Context } from 'probot';

export const isDiscussion = (
  payload: Context<'issue_comment' | 'discussion_comment' | 'pull_request_review_comment'>['payload']
): payload is Context<'discussion_comment'>['payload'] => 'discussion' in payload;

export const isPullRequest = (
  payload: Context<'issue_comment' | 'discussion_comment' | 'pull_request_review_comment'>['payload']
): payload is Context<'pull_request_review_comment'>['payload'] => 'pull_request' in payload;
