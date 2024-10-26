import { createOpenAI, OpenAIProvider } from '@ai-sdk/openai';

export class OpenAiService {
  constructor() {}

  createProvider(apiKey: string): OpenAIProvider {
    return createOpenAI({ apiKey, compatibility: 'strict' });
  }
}
