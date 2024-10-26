import { OpenAiModel } from './open-ai-model.type';

export type DrGitHubConfig = {
  conventions: string;
  openAiModel: OpenAiModel;
  branches: string[];
  run: 'branches' | 'labels';
};
