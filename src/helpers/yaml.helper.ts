import yaml, { JSON_SCHEMA } from 'js-yaml';
import { Config } from '~common/types';
import { InternalError } from '~errors';

export const readYaml = (content: string): Config => {
  try {
    return yaml.load(content, { json: true, schema: JSON_SCHEMA }) as Config;
  } catch {
    throw new InternalError('Unable to parse YAML file');
  }
};
