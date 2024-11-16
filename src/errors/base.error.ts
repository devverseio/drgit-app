/**
 * Base class for custom internal errors
 */
export class BaseError extends Error {
  readonly type: 'user' | 'system';

  constructor(message: string, type: 'user' | 'system', cause?: Error) {
    super(message);

    this.name = this.constructor.name;
    this.type = type;
    this.cause = cause;

    Error.captureStackTrace(this, this.constructor);
  }

  override toString(): string {
    return `${this.name}: ${this.message}`;
  }
}
