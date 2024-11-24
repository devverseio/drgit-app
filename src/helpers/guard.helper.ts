import { Context } from 'probot';
import { BaseError, SystemError, UserError } from '~errors';

export const isDiscussion = (
  payload: Context<
    'issue_comment' | 'discussion_comment' | 'pull_request_review_comment' | 'discussion' | 'issues'
  >['payload']
): payload is Context<'discussion_comment'>['payload'] => 'discussion' in payload;

export const isPullRequest = (
  payload: Context<
    'issue_comment' | 'discussion_comment' | 'pull_request_review_comment' | 'discussion' | 'issues'
  >['payload']
): payload is Context<'pull_request_review_comment'>['payload'] => 'pull_request' in payload;

export const isError = (error: unknown): error is Error => error instanceof Error;

export const isBaseError = (error: unknown): error is BaseError => error instanceof BaseError;

export const isSystemError = (error: unknown): error is SystemError => error instanceof SystemError;

export const isUserError = (error: unknown): error is UserError => error instanceof UserError;
