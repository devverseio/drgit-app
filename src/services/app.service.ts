import { RestEndpointMethodTypes } from '@octokit/plugin-rest-endpoint-methods';
import { Context } from 'probot';
import { Severity } from '~common/enums';
import { InternalError, OctokitError } from '~errors';
import { isError } from '~helpers';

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
      } catch (error: unknown) {
        throw new OctokitError(
          'Failed to get authenticated app data',
          Severity.ERROR,
          isError(error) ? error : undefined
        );
      }
    }
  }

  private ensureInitialized(): void {
    if (!this.appData) {
      throw new InternalError('AppService not initialized. Call init() first.');
    }
  }

  getAppSlug(): string | undefined {
    this.ensureInitialized();

    return this.appData!.slug;
  }

  getBotSlug(): string | undefined {
    this.ensureInitialized();

    return this.appData!.slug ? `${this.appData!.slug}[bot]` : undefined;
  }

  getAppNodeId(): string {
    this.ensureInitialized();

    return this.appData!.node_id;
  }
}
