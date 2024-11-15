import { Context } from 'probot';

export const isDiscussion = (
  payload: Context<'issue_comment' | 'discussion_comment' | 'pull_request_review_comment'>['payload']
): payload is Context<'discussion_comment'>['payload'] => {
  try {
    return 'discussion' in payload;
  } catch {
    return false;
  }
};

export const isPullRequest = (
  payload: Context<'issue_comment' | 'discussion_comment' | 'pull_request_review_comment'>['payload']
): payload is Context<'pull_request_review_comment'>['payload'] => {
  try {
    return 'pull_request' in payload;
  } catch {
    return false;
  }
};
