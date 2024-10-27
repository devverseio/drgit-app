import { OpenAiModel } from './open-ai-model.type';

export type Config = {
  conventions: string;
  openAiModel: OpenAiModel;
  branches: string[];
  run: 'branches' | 'labels';
};
