import { encoding_for_model as encodeForModel, TiktokenModel } from 'tiktoken';
import { Severity } from '~common/enums';
import { FileContent } from '~common/types';
import { SystemError } from '~errors';

export const calculateTokens = (fileContents: FileContent[], model: TiktokenModel): number => {
  const encoding = encodeForModel(model);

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

export const calculateContentTokens = (content: string, model: TiktokenModel): number => {
  const encoding = encodeForModel(model);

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
