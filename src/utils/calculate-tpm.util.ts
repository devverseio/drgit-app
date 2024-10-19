import { FileItem } from "../common/index.js";
import { estimateTokenCount } from "../helpers/index.js";

export const calculateTpm = (contents: FileItem[]): number => {
  return contents.reduce((acc, file) => {
    const tokenCount = estimateTokenCount(file.content);

    return acc + tokenCount;
  }, 0);
};
