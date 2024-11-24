import { describe, expect, it } from 'vitest';
import { Severity } from '../../src/common/enums';
import { BaseError, SystemError } from '../../src/errors';

describe('SystemError', () => {
  it('should initialize with correct properties', () => {
    const message = 'System error occurred';
    const severity = Severity.ERROR;
    const cause = new Error('Underlying system issue');

    const error = new SystemError(message, severity, cause);

    expect(error).toBeInstanceOf(SystemError);
    expect(error).toBeInstanceOf(BaseError);
    expect(error.message).toBe(message);
    expect(error.name).toBe('SystemError');
    expect(error.type).toBe('system');
    expect(error.severity).toBe(severity);
    expect(error.cause).toBe(cause);
    expect(error.stack).toBeDefined();
  });

  it('should default severity to Severity.ERROR if not provided', () => {
    const message = 'System error with default severity';

    const error = new SystemError(message);

    expect(error.severity).toBe(Severity.ERROR);
  });
});
