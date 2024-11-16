import { describe, expect, it } from 'vitest';
import { DiffError } from '../../src/errors/diff.error';

describe('DiffError', () => {
  it('should create an instance with default message and statusCode', () => {
    const error = new DiffError('Error in diff operation');
    expect(error).toBeInstanceOf(Error);
    expect(error.message).toBe('Error in diff operation');
    expect(error.type).toBe('system');
  });

  it('should allow custom message', () => {
    const error = new DiffError('Custom diff processing error.');
    expect(error.message).toBe('Custom diff processing error.');
  });
});
