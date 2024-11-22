import { Severity } from '~common/enums';

/**
 * Base class for custom internal errors
 */
export class BaseError extends Error {
  readonly type: 'user' | 'system';
  readonly severity: Severity;

  constructor(message: string, type: 'user' | 'system', severity: Severity = Severity.ERROR, cause?: unknown) {
    super(message);

    this.name = this.constructor.name;
    this.type = type;
    this.cause = cause;
    this.severity = severity;

    Error.captureStackTrace(this, this.constructor);
  }

  override toString(): string {
    return `${this.name}: ${this.message}`;
  }
}
