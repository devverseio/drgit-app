import { describe, expect, it } from 'vitest';
import { BaseError } from '../../src/errors/base.error';

describe('BaseError', () => {
  it('should create an instance with message and type', () => {
    const error = new BaseError('Base error message', 'system');

    expect(error).toBeInstanceOf(Error);
    expect(error.message).toBe('Base error message');
    expect(error.type).toBe('system');
  });
});
