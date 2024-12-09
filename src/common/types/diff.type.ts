import { DiffLine } from './diff-line.type';

export type Diff = {
  path: string;
  lines: DiffLine[];
};
