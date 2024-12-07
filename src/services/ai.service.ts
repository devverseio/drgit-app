import { createOpenAI, OpenAIProvider } from '@ai-sdk/openai';
import { LanguageModelV1 } from 'ai';
import { envs } from '~common/consts';
import { SupportedModel } from '~common/enums';
import { hashSha256 } from '~helpers';

export class AiService {
  private static instance: AiService;
  private provider: OpenAIProvider;

  private constructor() {
    this.provider = createOpenAI({ apiKey: envs.openAiKey, compatibility: 'strict' });
  }

  public static getInstance(): AiService {
    if (!AiService.instance) {
      AiService.instance = new AiService();
    }
    return AiService.instance;
  }

  public getModel(model: SupportedModel, apiKey: string, structuredOutputs: boolean = false): LanguageModelV1 {
    return this.provider(model, {
      logprobs: false,
      user: hashSha256(apiKey),
      structuredOutputs
    });
  }

  public getProvider(): OpenAIProvider {
    return this.provider;
  }
}
