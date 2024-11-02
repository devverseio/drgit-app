/**
 * Base class for custom internal errors
 */
export class InternalError extends Error {
  constructor(message: string) {
    super(message);

    this.name = this.constructor.name;

    Error.captureStackTrace(this, this.constructor);
  }

  toString(): string {
    return `${this.name}: ${this.message}`;
  }
}
