import { encoding_for_model as encodeForModel, TiktokenModel } from 'tiktoken';
import { Severity } from '~common/enums';
import { FileContent } from '~common/types';
import { SystemError } from '~errors';

export const calculateTokens = (fileContents: FileContent[], modelName: TiktokenModel): number => {
  const encoding = encodeForModel(modelName);

  try {
    const tokens = fileContents.reduce<number>((acc, file) => encoding.encode(file.content).length + acc, 0);

    return tokens;
  } catch (error) {
    throw new SystemError('Failed to calculate tokens', Severity.ERROR, error);
  } finally {
    // Clean up encoding resources
    encoding.free();
  }
};

export const calculateContentTokens = (content: string, modelName: TiktokenModel): number => {
  const encoding = encodeForModel(modelName);

  try {
    const tokens = encoding.encode(content);

    return tokens.length;
  } catch (error) {
    throw new SystemError('Failed to calculate tokens', Severity.ERROR, error);
  } finally {
    // Clean up encoding resources
    encoding.free();
  }
};
