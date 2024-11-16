import { describe, expect, it } from 'vitest';
import { InvalidApiKeyError } from '../../src/errors/invalid-api-key.error';

describe('InvalidApiKeyError', () => {
  it('should create an instance with default message and statusCode', () => {
    const error = new InvalidApiKeyError('Invalid Dr. GitHub API key');

    expect(error).toBeInstanceOf(Error);
    expect(error.message).toBe('Invalid Dr. GitHub API key');
    expect(error.type).toBe('user');
  });

  it('should allow custom message', () => {
    const error = new InvalidApiKeyError('Custom invalid API key message.');
    expect(error.message).toBe('Custom invalid API key message.');
  });
});
