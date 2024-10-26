import { CombinedLineGroup } from './combined-line-group.type';

export type DiffPosition = {
  path: string;
  positions: CombinedLineGroup[];
};
