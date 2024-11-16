import yaml, { JSON_SCHEMA } from 'js-yaml';
import { Severity } from '~common/enums';
import { ParseYamlError } from '~errors';
import { isError } from './gaurd.helper';

export const parseYaml = (content: string): unknown => {
  try {
    return yaml.load(content, { json: true, schema: JSON_SCHEMA });
  } catch (error: unknown) {
    throw new ParseYamlError('Unable to parse YAML file', Severity.ERROR, isError(error) ? error : undefined);
  }
};
