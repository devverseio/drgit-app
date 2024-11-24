/* eslint-disable @typescript-eslint/no-explicit-any */
import { BaseError, SystemError, UserError } from '../../src/errors';
import {
  isBaseError,
  isDiscussion,
  isDiscussionComment,
  isError,
  isInlineComment,
  isIssue,
  isIssueComment,
  isPullRequestComment,
  isSystemError,
  isUserError
} from '../../src/helpers';

describe('Guard helpers', () => {
  it('should return true when payload is a discussion', () => {
    const payload = { discussion: {} } as any;
    const result = isDiscussion(payload);

    expect(result).toBe(true);
  });

  it('should return false when payload is missing expected properties', () => {
    const payload = { comment: {} } as any;
    const result = isDiscussion(payload);

    expect(result).toBe(false);
  });

  it('should return true when payload is a discussion comment', () => {
    const payload = { comment: {}, discussion: {} } as any;
    const result = isDiscussionComment(payload);

    expect(result).toBe(true);
  });

  it('should return true when payload is an issue comment', () => {
    const payload = { comment: {}, issue: {} } as any;
    const result = isIssueComment(payload);

    expect(result).toBe(true);
  });

  it('should return true when payload is an inline comment', () => {
    const payload = { comment: {}, pull_request: {} } as any;
    const result = isInlineComment(payload);

    expect(result).toBe(true);
  });

  it('should return true when payload is a pull request comment', () => {
    const payload = { comment: {}, issue: {}, pull_request: {} } as any;
    const result = isPullRequestComment(payload);

    expect(result).toBe(true);
  });

  it('should return true when payload is an issue', () => {
    const payload = { issue: {} } as any;
    const result = isIssue(payload);

    expect(result).toBe(true);
  });

  it('should return true when error is an instance of Error', () => {
    const error = new Error('Test error');
    const result = isError(error);

    expect(result).toBe(true);
  });

  it('should return true when error is an instance of BaseError', () => {
    const error = new BaseError('Test error', 'system');
    const result = isBaseError(error);

    expect(result).toBe(true);
  });

  it('should return true when error is an instance of SystemError', () => {
    const error = new SystemError('Test system error');
    const result = isSystemError(error);

    expect(result).toBe(true);
  });

  it('should return true when error is a UserError instance', () => {
    const error = new UserError('User error occurred');
    const result = isUserError(error);

    expect(result).toBe(true);
  });

  it('should return false when error is not derived from Error class', () => {
    const error = { message: 'Not an Error instance' };
    const result = isError(error);

    expect(result).toBe(false);
  });

  it('should correctly identify payload types with additional unexpected properties', () => {
    const discussionPayload = { discussion: {}, unexpectedProp: true } as any;
    const discussionCommentPayload = { comment: {}, discussion: {}, unexpectedProp: true } as any;
    const inlineCommentPayload = { comment: {}, pull_request: {}, unexpectedProp: true } as any;
    const issueCommentPayload = { comment: {}, issue: {}, unexpectedProp: true } as any;
    const issuePayload = { issue: {}, unexpectedProp: true } as any;
    const pullRequestCommentPayload = { comment: {}, issue: {}, pull_request: {}, unexpectedProp: true } as any;

    expect(isDiscussion(discussionPayload)).toBe(true);
    expect(isDiscussionComment(discussionCommentPayload)).toBe(true);
    expect(isInlineComment(inlineCommentPayload)).toBe(true);
    expect(isIssueComment(issueCommentPayload)).toBe(true);
    expect(isIssue(issuePayload)).toBe(true);
    expect(isPullRequestComment(pullRequestCommentPayload)).toBe(true);
  });

  it('should return false for all guard helpers when payload is empty', () => {
    const payload = {} as any;

    expect(isDiscussion(payload)).toBe(false);
    expect(isDiscussionComment(payload)).toBe(false);
    expect(isInlineComment(payload)).toBe(false);
    expect(isIssueComment(payload)).toBe(false);
    expect(isIssue(payload)).toBe(false);
    expect(isPullRequestComment(payload)).toBe(false);
  });

  it('should correctly identify payload types with overlapping properties', () => {
    const discussionPayload = { discussion: {} } as any;
    const discussionCommentPayload = { comment: {}, discussion: {} } as any;
    const inlineCommentPayload = { comment: {}, pull_request: {} } as any;
    const issueCommentPayload = { comment: {}, issue: {} } as any;
    const pullRequestCommentPayload = { comment: {}, issue: {}, pull_request: {} } as any;
    const issuePayload = { issue: {} } as any;

    expect(isDiscussion(discussionPayload)).toBe(true);
    expect(isDiscussionComment(discussionCommentPayload)).toBe(true);
    expect(isInlineComment(inlineCommentPayload)).toBe(true);
    expect(isIssueComment(issueCommentPayload)).toBe(true);
    expect(isPullRequestComment(pullRequestCommentPayload)).toBe(true);
    expect(isIssue(issuePayload)).toBe(true);

    const baseError = new BaseError('Base error', 'system');
    const systemError = new SystemError('System error');
    const userError = new UserError('User error');
    const genericError = new Error('Generic error');

    expect(isError(genericError)).toBe(true);
    expect(isBaseError(baseError)).toBe(true);
    expect(isSystemError(systemError)).toBe(true);
    expect(isUserError(userError)).toBe(true);
  });

  it('should return false when non-error object is checked with isError, isBaseError, isSystemError, and isUserError', () => {
    const nonErrorObject = { someKey: 'someValue' };

    const resultIsError = isError(nonErrorObject);
    const resultIsBaseError = isBaseError(nonErrorObject);
    const resultIsSystemError = isSystemError(nonErrorObject);
    const resultIsUserError = isUserError(nonErrorObject);

    expect(resultIsError).toBe(false);
    expect(resultIsBaseError).toBe(false);
    expect(resultIsSystemError).toBe(false);
    expect(resultIsUserError).toBe(false);
  });

  it('should return false for incorrect payload types', () => {
    const incorrectErrors = [
      new Error('Generic error'),
      { name: 'NotAnError', message: 'This is not an error' }];

    incorrectErrors.forEach((error) => {
      expect(isBaseError(error)).toBe(false);
      expect(isSystemError(error)).toBe(false);
      expect(isUserError(error)).toBe(false);
    });
  });

  it('should correctly identify payload types and error instances', () => {
    const discussionPayload = { discussion: {} } as any;
    const discussionCommentPayload = { comment: {}, discussion: {} } as any;
    const inlineCommentPayload = { comment: {}, pull_request: {} } as any;
    const issueCommentPayload = { comment: {}, issue: {} } as any;
    const issuePayload = { issue: {} } as any;
    const pullRequestCommentPayload = { comment: {}, issue: {}, pull_request: {} } as any;

    expect(isDiscussion(discussionPayload)).toBe(true);
    expect(isDiscussionComment(discussionCommentPayload)).toBe(true);
    expect(isInlineComment(inlineCommentPayload)).toBe(true);
    expect(isIssueComment(issueCommentPayload)).toBe(true);
    expect(isIssue(issuePayload)).toBe(true);
    expect(isPullRequestComment(pullRequestCommentPayload)).toBe(true);

    const baseError = new BaseError('Base error', 'system');
    const systemError = new SystemError('System error');
    const userError = new UserError('User error');
    const genericError = new Error('Generic error');

    expect(isError(genericError)).toBe(true);
    expect(isBaseError(baseError)).toBe(true);
    expect(isSystemError(systemError)).toBe(true);
    expect(isUserError(userError)).toBe(true);
  });
});
