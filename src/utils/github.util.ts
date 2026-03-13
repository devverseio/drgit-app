import { DiffLine } from '~common/types';

export const extractDiffsFromPatch = (patch: string): DiffLine[] => {
  const diffLines: DiffLine[] = [];
  const hunkRegex = /@@ -\d+(?:,\d+)? \+(\d+)(?:,\d+)? @@([\s\S]*?)(?=@@|$)/g;

  let match;
  while ((match = hunkRegex.exec(patch)) !== null) {
    let lineNum = parseInt(match[1], 10);
    let startLine: number | null = null;
    let endLine: number | null = null;
    const addedLines: string[] = [];
    const deletedLines: string[] = [];

    const lines = match[2].split('\n');

    for (const line of lines) {
      if (line.startsWith('+')) {
        if (startLine === null) startLine = lineNum;
        endLine = lineNum;
        addedLines.push(line.slice(1));
        lineNum++;
      } else if (line.startsWith('-')) {
        deletedLines.push(line.slice(1));
        // Deleted lines do not advance the new-file line counter
      } else if (line.trim() !== '') {
        // Context line — counts in both old and new file
        lineNum++;
      }
    }

    if (startLine !== null && endLine !== null) {
      diffLines.push({
        start: startLine,
        end: endLine,
        addition: addedLines.join('\n'),
        deletion: deletedLines.join('\n')
      });
    }
  }

  return diffLines;
};
