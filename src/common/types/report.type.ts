export type Report = {
  name: string;
  path: string;
  quality: number;
  issues: number;
  issueTypes: string[];
  suggestions: string;
};
