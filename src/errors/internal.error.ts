/**
 * Base class for custom internal errors
 */
export class InternalError extends Error {
  constructor(message: string) {
    super(message);

    this.name = this.constructor.name;

    Error.captureStackTrace(this, this.constructor);
  }

  override toString(): string {
    return `${this.name}: ${this.message}`;
  }
}
