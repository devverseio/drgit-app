import yaml, { JSON_SCHEMA } from 'js-yaml';
import { Severity } from '~common/enums';
import { SystemError } from '~errors';

export const parseYaml = (content: string): unknown => {
  try {
    return yaml.load(content, { json: true, schema: JSON_SCHEMA });
  } catch (error) {
    throw new SystemError('Unable to parse YAML file', Severity.ERROR, error);
  }
};
