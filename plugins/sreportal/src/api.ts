import {
  createApiRef,
  type DiscoveryApi,
  type FetchApi,
} from '@backstage/frontend-plugin-api';
import type {
  AlertmanagerResource,
  Component,
  Fqdn,
  Image,
  Incident,
  IncidentPhase,
  Maintenance,
  MaintenancePhase,
  NetworkFlowGraph,
  Portal,
  ReleaseDayList,
  ReleaseList,
  ScalerList,
} from '@sreportal/plugin-sreportal-common';

/** Message shown when the plugin backend cannot reach SRE Portal. */
export const UNAVAILABLE_MESSAGE = 'SRE Portal is unavailable';

/** @public */
export type FqdnList = { fqdns: Fqdn[]; totalSize: number };

/** @public */
export type ImageList = { images: Image[]; totalCount: number };

/** @public */
export type FqdnQuery = {
  namespace?: string;
  source?: string;
  search?: string;
};

/** @public */
export type AlertQuery = {
  namespace?: string;
  search?: string;
  state?: string;
};

/** @public */
export type ComponentQuery = { group?: string };

/** @public */
export type MaintenanceQuery = { phase?: MaintenancePhase };

/** @public */
export type IncidentQuery = { phase?: IncidentPhase };

/** @public */
export type ReleaseQuery = {
  /** YYYY-MM-DD, empty for the latest day with releases. */
  day?: string;
};

/** @public */
export type ImageQuery = {
  search?: string;
  registryFilter?: string;
  tagTypeFilter?: string;
};

/** @public */
export type NetworkFlowQuery = { namespace?: string; search?: string };

/** @public */
export type ScalerQuery = {
  search?: string;
  kind?: string;
  failingOnly?: boolean;
};

/**
 * Read-only client for the SRE Portal plugin backend (`/api/sreportal`).
 * Every method rejects with an `Error` whose message is safe to show.
 *
 * @public
 */
export interface SreportalApi {
  listPortals(): Promise<Portal[]>;
  listFqdns(portal: string, query?: FqdnQuery): Promise<FqdnList>;
  listAlerts(
    portal: string,
    query?: AlertQuery,
  ): Promise<AlertmanagerResource[]>;
  listComponents(portal: string, query?: ComponentQuery): Promise<Component[]>;
  listMaintenances(
    portal: string,
    query?: MaintenanceQuery,
  ): Promise<Maintenance[]>;
  listIncidents(portal: string, query?: IncidentQuery): Promise<Incident[]>;
  listReleaseDays(portal: string): Promise<ReleaseDayList>;
  listReleases(portal: string, query?: ReleaseQuery): Promise<ReleaseList>;
  listImages(portal: string, query?: ImageQuery): Promise<ImageList>;
  getNetworkFlows(
    portal: string,
    query?: NetworkFlowQuery,
  ): Promise<NetworkFlowGraph>;
  listScalers(portal: string, query?: ScalerQuery): Promise<ScalerList>;
}

/** @public */
export const sreportalApiRef = createApiRef<SreportalApi>().with({
  id: 'plugin.sreportal.service',
  pluginId: 'sreportal',
});

/** An error answered by the plugin backend, with its HTTP status. */
export class SreportalApiError extends Error {
  constructor(message: string, readonly status: number) {
    super(message);
    this.name = 'SreportalApiError';
  }
}

type QueryValue = string | boolean | undefined;

function toSearch(query: Record<string, QueryValue>): string {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (value === undefined || value === '' || value === false) {
      continue;
    }
    params.set(key, String(value));
  }
  const search = params.toString();
  return search === '' ? '' : `?${search}`;
}

async function readErrorMessage(response: Response): Promise<string> {
  let message: string | undefined;
  try {
    const body = (await response.json()) as { error?: unknown } | null;
    if (typeof body?.error === 'string' && body.error !== '') {
      message = body.error;
    }
  } catch {
    // Not a JSON body, for example an HTML page from a proxy.
  }
  if (message !== undefined) {
    return message;
  }
  return response.status === 502
    ? UNAVAILABLE_MESSAGE
    : `Request failed with status ${response.status}`;
}

/**
 * Default {@link SreportalApi} implementation. It only talks to the plugin
 * backend, resolved with `discoveryApi.getBaseUrl('sreportal')`.
 *
 * @public
 */
export class DefaultSreportalApi implements SreportalApi {
  private readonly discoveryApi: DiscoveryApi;
  private readonly fetchApi: FetchApi;

  constructor(options: { discoveryApi: DiscoveryApi; fetchApi: FetchApi }) {
    this.discoveryApi = options.discoveryApi;
    this.fetchApi = options.fetchApi;
  }

  private async get<T>(
    path: string,
    query: Record<string, QueryValue> = {},
  ): Promise<T> {
    const baseUrl = await this.discoveryApi.getBaseUrl('sreportal');
    let response: Response;
    try {
      response = await this.fetchApi.fetch(
        `${baseUrl}${path}${toSearch(query)}`,
      );
    } catch {
      // `fetch` only rejects when the request could not be made at all.
      throw new SreportalApiError(UNAVAILABLE_MESSAGE, 502);
    }
    if (!response.ok) {
      throw new SreportalApiError(
        await readErrorMessage(response),
        response.status,
      );
    }
    return (await response.json()) as T;
  }

  private portalPath(portal: string, suffix: string): string {
    return `/portals/${encodeURIComponent(portal)}/${suffix}`;
  }

  async listPortals(): Promise<Portal[]> {
    const body = await this.get<{ portals: Portal[] }>('/portals');
    return body.portals;
  }

  listFqdns(portal: string, query: FqdnQuery = {}): Promise<FqdnList> {
    return this.get(this.portalPath(portal, 'fqdns'), query);
  }

  async listAlerts(
    portal: string,
    query: AlertQuery = {},
  ): Promise<AlertmanagerResource[]> {
    const body = await this.get<{ alertmanagers: AlertmanagerResource[] }>(
      this.portalPath(portal, 'alerts'),
      query,
    );
    return body.alertmanagers;
  }

  async listComponents(
    portal: string,
    query: ComponentQuery = {},
  ): Promise<Component[]> {
    const body = await this.get<{ components: Component[] }>(
      this.portalPath(portal, 'components'),
      query,
    );
    return body.components;
  }

  async listMaintenances(
    portal: string,
    query: MaintenanceQuery = {},
  ): Promise<Maintenance[]> {
    const body = await this.get<{ maintenances: Maintenance[] }>(
      this.portalPath(portal, 'maintenances'),
      query,
    );
    return body.maintenances;
  }

  async listIncidents(
    portal: string,
    query: IncidentQuery = {},
  ): Promise<Incident[]> {
    const body = await this.get<{ incidents: Incident[] }>(
      this.portalPath(portal, 'incidents'),
      query,
    );
    return body.incidents;
  }

  listReleaseDays(portal: string): Promise<ReleaseDayList> {
    return this.get(this.portalPath(portal, 'releases/days'));
  }

  listReleases(portal: string, query: ReleaseQuery = {}): Promise<ReleaseList> {
    return this.get(this.portalPath(portal, 'releases'), query);
  }

  listImages(portal: string, query: ImageQuery = {}): Promise<ImageList> {
    return this.get(this.portalPath(portal, 'images'), {
      search: query.search,
      registry_filter: query.registryFilter,
      tag_type_filter: query.tagTypeFilter,
    });
  }

  getNetworkFlows(
    portal: string,
    query: NetworkFlowQuery = {},
  ): Promise<NetworkFlowGraph> {
    return this.get(this.portalPath(portal, 'network-flows'), query);
  }

  listScalers(portal: string, query: ScalerQuery = {}): Promise<ScalerList> {
    return this.get(this.portalPath(portal, 'scalers'), {
      search: query.search,
      kind: query.kind,
      failing_only: query.failingOnly,
    });
  }
}
