import { OpenAiModel } from './models.type';

export type DrGitHubConfig = {
  conventions?: string;
  openAiModel?: OpenAiModel;
  branches?: string[];
  run?: 'branches' | 'labels';
};
