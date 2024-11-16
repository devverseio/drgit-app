import { Severity } from '~common/enums';
import { BaseError } from './base.error';

export class ParseYamlError extends BaseError {
  constructor(message = 'Unable to parse YAML file', severity: Severity = Severity.ERROR, cause?: Error) {
    super(message, 'user', severity, cause);
  }
}
