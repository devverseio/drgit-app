import { Context } from 'probot';
import { describe, expect, it } from 'vitest';
import { isDiscussion, isPullRequest } from '../../src/helpers';

describe('event helpers', () => {
  it('should return true when payload is a discussion comment', () => {
    const payload = { discussion: {} } as Context<'discussion_comment'>['payload'];
    const result = isDiscussion(payload);

    expect(result).toBe(true);
  });

  it('should return false when payload does not have expected properties', () => {
    const payload = { unexpectedProperty: {} } as any;
    const result = isDiscussion(payload);

    expect(result).toBe(false);
  });

  it('should return false when payload is not a discussion comment', () => {
    const payload = { issue: {} } as Context<'issue_comment'>['payload'];
    const result = isDiscussion(payload);

    expect(result).toBe(false);
  });

  it('should return false when payload is missing expected properties', () => {
    const payload = {} as any;
    const resultDiscussion = isDiscussion(payload);
    const resultPullRequest = isPullRequest(payload);

    expect(resultDiscussion).toBe(false);
    expect(resultPullRequest).toBe(false);
  });

  it('should return false when payload is empty for both isDiscussion and isPullRequest', () => {
    const payload = {} as any;
    const discussionResult = isDiscussion(payload);
    const pullRequestResult = isPullRequest(payload);

    expect(discussionResult).toBe(false);
    expect(pullRequestResult).toBe(false);
  });

  it('should return true for discussion payload with additional properties', () => {
    const payload = { discussion: {}, unrelatedProperty: 'value' } as any;
    const result = isDiscussion(payload);

    expect(result).toBe(true);
  });

  it('should return false when payload is null', () => {
    const payload = null as any;
    const resultDiscussion = isDiscussion(payload);
    const resultPullRequest = isPullRequest(payload);

    expect(resultDiscussion).toBe(false);
    expect(resultPullRequest).toBe(false);
  });

  it('should return true when payload is a pull request review comment', () => {
    const payload = { pull_request: {} } as Context<'pull_request_review_comment'>['payload'];
    const result = isPullRequest(payload);

    expect(result).toBe(true);
  });
});
