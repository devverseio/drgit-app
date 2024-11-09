import { RestEndpointMethodTypes } from '@octokit/plugin-rest-endpoint-methods';
import { Context } from 'probot';
import { InternalError } from '~errors';

export class AppService {
  private static instance: AppService;
  private appData?: RestEndpointMethodTypes['apps']['getAuthenticated']['response']['data'];

  private constructor() {}

  public static getInstance(): AppService {
    if (!AppService.instance) {
      AppService.instance = new AppService();
    }

    return AppService.instance;
  }

  async init(context: Context): Promise<void> {
    if (!this.appData) {
      try {
        const { data } = await context.octokit.apps.getAuthenticated();

        this.appData = data;
      } catch {
        throw new InternalError('Initialization of app data failed.');
      }
    }
  }

  getAppSlug(): string | undefined {
    if (!this.appData) {
      throw new InternalError('AppService not initialized. Call init() first.');
    }

    return this.appData.slug;
  }

  getBotSlug(): string {
    if (!this.appData) {
      throw new InternalError('AppService not initialized. Call init() first.');
    }

    return `${this.appData.slug}[bot]`;
  }

  getAppNodeId(): string {
    if (!this.appData) {
      throw new InternalError('AppService not initialized. Call init() first.');
    }

    return this.appData.node_id;
  }
}
