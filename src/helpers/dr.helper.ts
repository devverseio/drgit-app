import _ from 'lodash';
import { encoding_for_model as encodeForModel, TiktokenModel } from 'tiktoken';
import { Config, FileContent } from '~common/types';

export const calculateTokens = (fileContents: FileContent[], modelName: TiktokenModel): number => {
  const encoding = encodeForModel(modelName);

  const tokens = fileContents.reduce<number>((acc, file) => {
    const tokens = encoding.encode(file.content);
    return acc + tokens.length;
  }, 0);

  // Clean up encoding resources
  encoding.free();

  return tokens;
};

export const calculateContentTokens = (content: string, modelName: TiktokenModel): number => {
  const encoding = encodeForModel(modelName);
  const tokens = encoding.encode(content);

  // Clean up encoding resources
  encoding.free();

  return tokens.length;
};

export const mergeConfig = <T extends Config>(defaultConfig: T, userConfig: T): T => _.merge(defaultConfig, userConfig);
