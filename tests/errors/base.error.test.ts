import { describe, expect, it } from 'vitest';
import { Severity } from '../../src/common/enums';
import { BaseError } from '../../src/errors';

describe('BaseError', () => {
  it('should initialize with correct properties', () => {
    const message = 'Base error message';
    const type: 'user' | 'system' = 'system';
    const severity = Severity.ERROR;
    const cause = new Error('Cause of the error');

    const error = new BaseError(message, type, severity, cause);

    expect(error.message).toBe(message);
    expect(error.name).toBe('BaseError');
    expect(error.type).toBe(type);
    expect(error.severity).toBe(severity);
    expect(error.cause).toBe(cause);
    expect(error.stack).toBeDefined();
  });

  it('should default severity to Severity.ERROR if not provided', () => {
    const message = 'Default severity error';
    const type: 'user' | 'system' = 'user';

    const error = new BaseError(message, type);

    expect(error.severity).toBe(Severity.ERROR);
  });

  it('should correctly override toString method', () => {
    const message = 'Error toString test';
    const type: 'user' | 'system' = 'user';

    const error = new BaseError(message, type);

    expect(error.toString()).toBe(`BaseError: ${message}`);
  });
});
