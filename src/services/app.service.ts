import { RestEndpointMethodTypes } from '@octokit/plugin-rest-endpoint-methods';
import { Context } from 'probot';

export class AppService {
  private appData?: RestEndpointMethodTypes['apps']['getAuthenticated']['response']['data'];

  constructor() {}

  private async getAppData(
    context: Context
  ): Promise<RestEndpointMethodTypes['apps']['getAuthenticated']['response']['data']> {
    if (!this.appData) {
      const { data } = await context.octokit.apps.getAuthenticated();
      this.appData = data;
    }

    return this.appData;
  }

  async getAppSlug(context: Context): Promise<string | undefined> {
    const appData = await this.getAppData(context);

    return appData?.slug;
  }

  async getAppNodeId(context: Context): Promise<string | undefined> {
    const appData = await this.getAppData(context);

    return appData?.node_id;
  }
}
