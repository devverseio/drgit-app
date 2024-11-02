import { RestEndpointMethodTypes } from '@octokit/plugin-rest-endpoint-methods';
import { Context } from 'probot';

export class AppService {
  constructor() {}

  private getApp(context: Context): Promise<RestEndpointMethodTypes['apps']['getAuthenticated']['response']> {
    return context.octokit.apps.getAuthenticated();
  }

  async getAppSlug(context: Context): Promise<string | undefined> {
    const { data: app } = await this.getApp(context);

    return app?.slug;
  }

  async getAppNodeId(context: Context): Promise<string | undefined> {
    const { data: app } = await this.getApp(context);

    return app?.node_id;
  }
}
