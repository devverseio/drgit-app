import yaml, { JSON_SCHEMA } from 'js-yaml';
import { InternalError } from '~errors';

export const parseYaml = (content: string): unknown => {
  try {
    return yaml.load(content, { json: true, schema: JSON_SCHEMA });
  } catch {
    throw new InternalError('Unable to parse YAML file');
  }
};
