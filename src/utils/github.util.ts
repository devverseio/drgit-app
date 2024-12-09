import { DiffLine } from '~common/types';

const hunkRegex = /@@ -\d+(?:,\d+)? \+(\d+)(?:,(\d+))? @@([\s\S]*?)(?=@@|$)/g;

export const extractDiffsFromPatch = (patch: string): DiffLine[] => {
  const diffLines = [];

  let match;
  while ((match = hunkRegex.exec(patch)) !== null) {
    const allCleanedLines = match[3].split('\n').flatMap((line) => (!!line.trim() ? line.trim() : []));
    const firstAdditionIndex = allCleanedLines.findIndex((line) => line.startsWith('+'));
    const totalLinesBeforeFirstAddition = allCleanedLines.filter(
      (line, lineIndex) => /^[^-+]/.test(line) && lineIndex < firstAdditionIndex
    ).length;
    const firstDeletionIndex = allCleanedLines.findIndex((line) => line.startsWith('-'));
    const totalLinesAfterLastAddition = allCleanedLines.filter(
      (line, lineIndex) => /^[^-+]/.test(line) && lineIndex < firstDeletionIndex
    ).length;

    const start = parseInt(match[1], 10) + totalLinesBeforeFirstAddition;
    const lineCount = match[2] ? parseInt(match[2], 10) : 1;
    const end = start - totalLinesBeforeFirstAddition + lineCount - 1 - totalLinesAfterLastAddition;

    const addition = allCleanedLines
      .filter((line) => !line.startsWith('-'))
      .map((line) => (line.startsWith('+') ? line.slice(1) : line))
      .join('\n');

    const deletion = allCleanedLines
      .filter((line) => !line.startsWith('+'))
      .map((line) => (line.startsWith('-') ? line.slice(1) : line))
      .join('\n');

    diffLines.push({ start, end, addition, deletion });
  }

  return diffLines;
};
