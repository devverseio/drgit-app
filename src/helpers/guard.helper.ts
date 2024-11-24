import { Context } from 'probot';
import { BaseError, SystemError, UserError } from '~errors';

export const isDiscussion = (payload: Context['payload']): payload is Context<'discussion'>['payload'] =>
  'discussion' in payload;

export const isDiscussionComment = (payload: Context['payload']): payload is Context<'discussion_comment'>['payload'] =>
  'comment' in payload && 'discussion' in payload;

export const isInlineComment = (
  payload: Context['payload']
): payload is Context<'pull_request_review_comment'>['payload'] =>
  'comment' in payload && 'pull_request' in payload && !!payload.pull_request;

export const isIssueComment = (payload: Context['payload']): payload is Context<'issue_comment'>['payload'] =>
  'comment' in payload && 'issue' in payload && (!('pull_request' in payload) || !payload.pull_request);

export const isIssue = (payload: Context['payload']): payload is Context<'issues'>['payload'] => 'issue' in payload;

export const isPullRequestComment = (payload: Context['payload']): payload is Context<'issue_comment'>['payload'] =>
  'comment' in payload && 'issue' in payload && 'pull_request' in payload && !!payload.pull_request;

export const isError = (error: unknown): error is Error => error instanceof Error;

export const isBaseError = (error: unknown): error is BaseError => error instanceof BaseError;

export const isSystemError = (error: unknown): error is SystemError => error instanceof SystemError;

export const isUserError = (error: unknown): error is UserError => error instanceof UserError;
