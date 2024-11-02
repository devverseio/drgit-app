import { Context } from 'probot';
import { CommentService, ConfigService, OpenAiService, TemplateService } from '~services';

export class ConversationalChatHandler {
  constructor(
    private commentService: CommentService,
    private configService: ConfigService,
    private templateService: TemplateService,
    private openAiService: OpenAiService
  ) {}

  async handle(context: Context): Promise<void> {
    const [apiKey, config] = await Promise.all([
      this.configService.getApiKey(context),
      this.configService.getConfig(context)]);
  }
}
