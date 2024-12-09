import { DiffLine } from '~common/types';

const hunkRegex = /@@ -\d+(?:,\d+)? \+(\d+)(?:,(\d+))? @@([\s\S]*?)(?=@@|$)/g;

export const extractDiffFromPatch = (patch: string): DiffLine[] => {
  const positions: DiffLine[] = [];

  let match;
  while ((match = hunkRegex.exec(patch)) !== null) {
    const start = parseInt(match[1], 10);
    const lineCount = match[2] ? parseInt(match[2], 10) : 1;
    const end = start + lineCount - 1;

    // Extracting the addition diff content from the matched group
    const addition = match[3]
      .split('\n')
      .filter((line) => line.startsWith('+') && !line.startsWith('+++')) // Only added lines
      .map((line) => line.slice(1)) // Remove the '+' sign
      .join('\n'); // Join lines back to a single string

    // Extracting the deletion diff content from the matched group
    const deletion = match[3]
      .split('\n')
      .filter((line) => line.startsWith('-') && !line.startsWith('---')) // Only deleted lines
      .map((line) => line.slice(1)) // Remove the '-' sign
      .join('\n'); // Join lines back to a single string

    positions.push({ start, end, addition, deletion });
  }

  return positions;
};
