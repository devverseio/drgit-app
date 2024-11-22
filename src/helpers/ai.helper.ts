import { encoding_for_model as encodeForModel, TiktokenModel } from 'tiktoken';
import { FileContent } from '~common/types';

export const calculateTokens = (fileContents: FileContent[], modelName: TiktokenModel): number => {
  const encoding = encodeForModel(modelName);

  try {
    const tokens = fileContents.reduce<number>((acc, file) => encoding.encode(file.content).length + acc, 0);

    return tokens;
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
  } finally {
    // Clean up encoding resources
    encoding.free();
  }
};
