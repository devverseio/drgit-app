import { Context, Probot } from 'probot';
import { defaultDrGitHubConfig } from '~common/consts';
import { InternalErrorCode } from '~common/enums';
import { DrGitHubConfig, ReturnData } from '~common/types';
import { appConfig } from '~configs';
import { getFileFromRepo, getGitHubRepoVariable, handleReturnData, handleReturnError, mergeConfig } from '~helpers';

export class ConfigService {
  constructor(private app: Probot) {}

  async getApiKey(context: Context): Promise<string> {
    const {
      data: { value: apiKey }
    } = await getGitHubRepoVariable(appConfig.openAi.apiKeyName, context);
    return apiKey;
  }

  async getConfig(context: Context): Promise<ReturnData<DrGitHubConfig>> {
    try {
      const { owner, repo } = context.repo();
      const response = await getFileFromRepo(owner, repo, context);

      const userConfig: DrGitHubConfig =
        !Array.isArray(response.data) && response.data.type === 'file' && response.data.content
          ? JSON.parse(Buffer.from(response.data.content, 'base64').toString('utf8'))
          : {};

      if (!this.validateUserConfig) {
        return handleReturnError(new Error('Invalid configuration'), InternalErrorCode.INVALID_CONFIG);
      }

      return handleReturnData(mergeConfig(defaultDrGitHubConfig, userConfig));
    } catch {
      return handleReturnData(defaultDrGitHubConfig);
    }
  }

  private validateUserConfig(userConfig: DrGitHubConfig) {
    // TODO Validate user defined config file

    return true;
  }
}
