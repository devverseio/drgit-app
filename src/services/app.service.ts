import { RestEndpointMethodTypes } from '@octokit/plugin-rest-endpoint-methods';
import { Context } from 'probot';
import { Severity } from '~common/enums';
import { SystemError } from '~errors';
import { GitHubService } from './github.service';

export class AppService {
  private static instance: AppService;
  private appData?: RestEndpointMethodTypes['apps']['getAuthenticated']['response']['data'];
  private user?: RestEndpointMethodTypes['users']['getByUsername']['response']['data'];

  private constructor() {}

  public static getInstance(): AppService {
    if (!AppService.instance) {
      AppService.instance = new AppService();
    }

    return AppService.instance;
  }

  async init(context: Context): Promise<void> {
    if (!this.appData || !this.user) {
      try {
        const { data } = await GitHubService.getAuthenticated(context);

        this.appData = data;

        this.user = await GitHubService.getByUsername(this.appData!.slug + '[bot]', context);
      } catch (error) {
        throw new SystemError('Failed to get authenticated app data', Severity.ERROR, error);
      }
    }
  }

  private ensureInitialized(): void {
    if (!this.appData) {
      throw new SystemError('AppService not initialized. Call init() first.');
    }
  }

  getAppSlug(): string | undefined {
    this.ensureInitialized();

    return this.appData!.slug;
  }

  getLogin(): string {
    this.ensureInitialized();

    return this.user!.login;
  }

  getEmail(): string {
    this.ensureInitialized();

    return `${this.user!.id}+${this.user!.login}@users.noreply.github.com`;
  }
}
