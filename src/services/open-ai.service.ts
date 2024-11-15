import { createOpenAI, OpenAIProvider } from '@ai-sdk/openai';
import { LanguageModelV1 } from 'ai';
import { envs } from '~common/consts';
import { SupportedModel } from '~common/enums';
import { hashSha256 } from '~helpers';

export class OpenAiService {
  private static instance: OpenAiService;
  private provider: OpenAIProvider;

  private constructor() {
    this.provider = createOpenAI({ apiKey: envs.openAiKey, compatibility: 'strict' });
  }

  public static getInstance(): OpenAiService {
    if (!OpenAiService.instance) {
      OpenAiService.instance = new OpenAiService();
    }

    return OpenAiService.instance;
  }

  public getModel(model: SupportedModel, apiKey: string): LanguageModelV1 {
    return this.provider(model, {
      logprobs: false,
      user: hashSha256(apiKey)
    });
  }

  public getProvider(): OpenAIProvider {
    return this.provider;
  }
}
