import { Context, Probot } from 'probot';
import { appConfig } from '~configs';
import { getDrGitHubConfig, getGitHubRepoVariable } from '~helpers';

export class ConfigService {
  constructor(private app: Probot) {}

  async getApiKey(context: Context) {
    const {
      data: { value: apiKey }
    } = await getGitHubRepoVariable(appConfig.openAi.apiKeyName, context);
    return apiKey;
  }

  async getDrGitHubConfig(context: Context) {
    return await getDrGitHubConfig(context);
  }
}
