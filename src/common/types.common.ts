export type Report = {
  filename: string;
  path: string;
  quality: number;
  issues: number;
  issueTypes: string[];
  suggestions: string;
};

export type FileItem = {
  name: string;
  path: string;
  content: string;
};
