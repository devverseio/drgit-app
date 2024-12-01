export type FileChange = {
  filename: string;
  change: string;
};

export type Walkthrough = {
  walkthrough: string;
  changes: FileChange[];
};
