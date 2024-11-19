import { Severity } from '~common/enums';
import { BaseError } from './base.error';

export class OctokitError extends BaseError {
  constructor(message = 'Failed to call Octokit', severity: Severity = Severity.ERROR, cause?: unknown) {
    super(message, 'system', severity, cause);
  }
}
