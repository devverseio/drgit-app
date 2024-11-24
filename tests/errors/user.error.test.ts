import { describe, expect, it } from 'vitest';
import { Severity } from '../../src/common/enums';
import { BaseError, UserError } from '../../src/errors';

describe('UserError', () => {
  it('should initialize with correct properties', () => {
    const message = 'User error occurred';
    const severity = Severity.WARNING;
    const cause = new Error('User input issue');

    const error = new UserError(message, severity, cause);

    expect(error).toBeInstanceOf(UserError);
    expect(error).toBeInstanceOf(BaseError);
    expect(error.message).toBe(message);
    expect(error.name).toBe('UserError');
    expect(error.type).toBe('user');
    expect(error.severity).toBe(severity);
    expect(error.cause).toBe(cause);
    expect(error.stack).toBeDefined();
  });

  it('should default severity to Severity.ERROR if not provided', () => {
    const message = 'User error with default severity';

    const error = new UserError(message);

    expect(error.severity).toBe(Severity.ERROR);
  });
});
