import yaml, { JSON_SCHEMA } from 'js-yaml';
import { InternalError } from '~errors';

export const parseYaml = <T>(content: string): T => {
  try {
    return yaml.load(content, { json: true, schema: JSON_SCHEMA }) as T;
  } catch {
    throw new InternalError('Unable to parse YAML file');
  }
};
