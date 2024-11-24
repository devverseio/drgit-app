import { Context } from 'probot';
import { BaseError, SystemError, UserError } from '~errors';

export const isDiscussionComment = (payload: Context['payload']): payload is Context<'discussion_comment'>['payload'] =>
  'comment' in payload;

export const isDiscussion = (payload: Context['payload']): payload is Context<'discussion'>['payload'] =>
  'discussion' in payload;

export const isPullRequest = (
  payload: Context['payload']
): payload is Context<'pull_request_review_comment'>['payload'] => 'pull_request' in payload;

export const isIssue = (payload: Context['payload']): payload is Context<'issues'>['payload'] => 'issue' in payload;

export const isComment = (payload: Context['payload']): payload is Context<'pull_request_review_comment'>['payload'] =>
  'comment' in payload;

export const isError = (error: unknown): error is Error => error instanceof Error;

export const isBaseError = (error: unknown): error is BaseError => error instanceof BaseError;

export const isSystemError = (error: unknown): error is SystemError => error instanceof SystemError;

export const isUserError = (error: unknown): error is UserError => error instanceof UserError;
