import { Code, ConnectError, createClient } from '@connectrpc/connect';
import type { Client, Transport } from '@connectrpc/connect';
import type { HealthStatus } from '@sreportal/plugin-sreportal-common';
import express from 'express';
import Router from 'express-promise-router';
import { createSreportalTransport } from './client';
import type { SreportalConfig } from './config';
import { AlertmanagerService } from './gen/sreportal/v1/alertmanager_pb';
import { DNSService } from './gen/sreportal/v1/dns_pb';
import { ImageService } from './gen/sreportal/v1/image_pb';
import { NetworkPolicyService } from './gen/sreportal/v1/netpol_pb';
import { PortalService } from './gen/sreportal/v1/portal_pb';
import { ReleaseService } from './gen/sreportal/v1/release_pb';
import { ScalerService } from './gen/sreportal/v1/scaler_pb';
import {
  IncidentPhase,
  MaintenancePhase,
  StatusService,
} from './gen/sreportal/v1/status_pb';
import {
  mapAlertmanager,
  mapComponent,
  mapFqdn,
  mapImage,
  mapIncident,
  mapMaintenance,
  mapNetworkFlowGraph,
  mapPortal,
  mapReleaseDays,
  mapReleaseList,
  mapScalerList,
} from './mappers';

/**
 * The read-only SRE Portal Connect clients used by the plugin routes.
 *
 * @public
 */
export type SreportalClients = {
  portal: Client<typeof PortalService>;
  dns: Client<typeof DNSService>;
  alertmanager: Client<typeof AlertmanagerService>;
  status: Client<typeof StatusService>;
  release: Client<typeof ReleaseService>;
  image: Client<typeof ImageService>;
  netpol: Client<typeof NetworkPolicyService>;
  scaler: Client<typeof ScalerService>;
};

/** Creates the Connect clients for every service the read routes call. */
export function createSreportalClients(transport: Transport): SreportalClients {
  return {
    portal: createClient(PortalService, transport),
    dns: createClient(DNSService, transport),
    alertmanager: createClient(AlertmanagerService, transport),
    status: createClient(StatusService, transport),
    release: createClient(ReleaseService, transport),
    image: createClient(ImageService, transport),
    netpol: createClient(NetworkPolicyService, transport),
    scaler: createClient(ScalerService, transport),
  };
}

const UNAVAILABLE = { error: 'SRE Portal is unavailable' };

const HTTP_STATUS_BY_CODE: Partial<Record<Code, number>> = {
  [Code.InvalidArgument]: 400,
  [Code.FailedPrecondition]: 400,
  [Code.OutOfRange]: 400,
  [Code.Unauthenticated]: 401,
  [Code.PermissionDenied]: 403,
  [Code.NotFound]: 404,
  [Code.AlreadyExists]: 409,
  [Code.Aborted]: 409,
  [Code.ResourceExhausted]: 429,
  [Code.Unimplemented]: 501,
  [Code.DeadlineExceeded]: 504,
};

/**
 * True when the error, or one of its causes, is a Node network error such as
 * `ECONNREFUSED`. The Connect transport reports those as `internal` errors
 * carrying the system error as `cause`.
 */
function isNetworkError(error: unknown): boolean {
  // Not `instanceof Error`: system errors can come from another JS realm.
  let current = error;
  for (let depth = 0; depth < 5; depth++) {
    if (typeof current !== 'object' || current === null) {
      return false;
    }
    const { code, cause } = current as { code?: unknown; cause?: unknown };
    if (typeof code === 'string' && /^(E[A-Z]+|UND_ERR_\w+)$/.test(code)) {
      return true;
    }
    current = cause;
  }
  return false;
}

/**
 * Translates an RPC failure into an HTTP status and JSON body. Errors that are
 * not Connect errors, Connect `unavailable` errors and network failures mean
 * SRE Portal could not be reached (502). Other Connect errors keep their meaning and message.
 */
function toHttpError(error: unknown): { status: number; body: object } {
  if (
    !(error instanceof ConnectError) ||
    error.code === Code.Unavailable ||
    isNetworkError(error)
  ) {
    return { status: 502, body: UNAVAILABLE };
  }
  return {
    status: HTTP_STATUS_BY_CODE[error.code] ?? 500,
    body: { error: error.rawMessage },
  };
}

function queryString(req: express.Request, name: string): string {
  const value = req.query[name];
  return typeof value === 'string' ? value : '';
}

function queryFlag(req: express.Request, name: string): boolean {
  const value = queryString(req, name).toLowerCase();
  return value === 'true' || value === '1';
}

const MAINTENANCE_PHASES: Record<string, MaintenancePhase> = {
  upcoming: MaintenancePhase.UPCOMING,
  in_progress: MaintenancePhase.IN_PROGRESS,
  completed: MaintenancePhase.COMPLETED,
};

const INCIDENT_PHASES: Record<string, IncidentPhase> = {
  investigating: IncidentPhase.INVESTIGATING,
  identified: IncidentPhase.IDENTIFIED,
  monitoring: IncidentPhase.MONITORING,
  resolved: IncidentPhase.RESOLVED,
};

const HEALTH_TIMEOUT_MS = 5000;

async function probeSreportal(
  baseUrl: string,
): Promise<HealthStatus['sreportal']> {
  try {
    const res = await fetch(`${baseUrl.replace(/\/+$/, '')}/api/health`, {
      signal: AbortSignal.timeout(HEALTH_TIMEOUT_MS),
    });
    if (!res.ok) {
      return 'unavailable';
    }
    const body = (await res.json()) as { status?: unknown } | null;
    return body?.status === 'healthy' ? 'ok' : 'unavailable';
  } catch {
    return 'unavailable';
  }
}

export async function createRouter({
  config,
  clients = createSreportalClients(createSreportalTransport(config)),
}: {
  config: SreportalConfig;
  /** Overrides the clients built from `config`, used by tests. */
  clients?: SreportalClients;
}): Promise<express.Router> {
  const router = Router();

  /**
   * Calls the RPC, then answers 200 with the mapped result. Only the RPC is
   * guarded: its failures are translated by `toHttpError`, while a mapping bug
   * is a plugin error and surfaces as a 500.
   */
  async function upstream<R, T>(
    res: express.Response,
    call: () => Promise<R>,
    map: (response: R) => T,
  ): Promise<void> {
    let response: R;
    try {
      response = await call();
    } catch (error) {
      const { status, body } = toHttpError(error);
      res.status(status).json(body);
      return;
    }
    res.json(map(response));
  }

  /** Parses an optional phase filter, answering 400 when it is unknown. */
  function parsePhase<T extends number>(
    req: express.Request,
    res: express.Response,
    phases: Record<string, T>,
    unspecified: T,
  ): T | undefined {
    const raw = queryString(req, 'phase');
    if (raw === '') {
      return unspecified;
    }
    const phase = Object.hasOwn(phases, raw) ? phases[raw] : undefined;
    if (phase === undefined) {
      res.status(400).json({
        error: `Invalid phase "${raw}", expected one of ${Object.keys(
          phases,
        ).join(', ')}`,
      });
    }
    return phase;
  }

  router.get('/health', async (_req, res) => {
    const status: HealthStatus = {
      plugin: 'ok',
      sreportal: await probeSreportal(config.baseUrl),
    };
    res.json(status);
  });

  router.get('/portals', (_req, res) =>
    upstream(
      res,
      () => clients.portal.listPortals({ namespace: '' }),
      r => ({ portals: r.portals.map(mapPortal) }),
    ),
  );

  router.get('/portals/:portal/fqdns', (req, res) =>
    upstream(
      res,
      () =>
        clients.dns.listFQDNs({
          portal: req.params.portal,
          namespace: queryString(req, 'namespace'),
          source: queryString(req, 'source'),
          search: queryString(req, 'search'),
          pageSize: 0,
        }),
      r => ({ fqdns: r.fqdns.map(mapFqdn), totalSize: r.totalSize }),
    ),
  );

  router.get('/portals/:portal/alerts', (req, res) =>
    upstream(
      res,
      () =>
        clients.alertmanager.listAlerts({
          portal: req.params.portal,
          namespace: queryString(req, 'namespace'),
          search: queryString(req, 'search'),
          state: queryString(req, 'state'),
        }),
      r => ({ alertmanagers: r.alertmanagers.map(mapAlertmanager) }),
    ),
  );

  router.get('/portals/:portal/components', (req, res) =>
    upstream(
      res,
      () =>
        clients.status.listComponents({
          portalRef: req.params.portal,
          group: queryString(req, 'group'),
        }),
      r => ({ components: r.components.map(mapComponent) }),
    ),
  );

  router.get('/portals/:portal/maintenances', async (req, res) => {
    const phase = parsePhase(
      req,
      res,
      MAINTENANCE_PHASES,
      MaintenancePhase.UNSPECIFIED,
    );
    if (phase === undefined) {
      return;
    }
    await upstream(
      res,
      () =>
        clients.status.listMaintenances({
          portalRef: req.params.portal,
          phase,
        }),
      r => ({ maintenances: r.maintenances.map(mapMaintenance) }),
    );
  });

  router.get('/portals/:portal/incidents', async (req, res) => {
    const phase = parsePhase(
      req,
      res,
      INCIDENT_PHASES,
      IncidentPhase.UNSPECIFIED,
    );
    if (phase === undefined) {
      return;
    }
    await upstream(
      res,
      () =>
        clients.status.listIncidents({
          portalRef: req.params.portal,
          phase,
        }),
      r => ({ incidents: r.incidents.map(mapIncident) }),
    );
  });

  router.get('/portals/:portal/releases/days', (req, res) =>
    upstream(
      res,
      () => clients.release.listReleaseDays({ portal: req.params.portal }),
      mapReleaseDays,
    ),
  );

  router.get('/portals/:portal/releases', (req, res) =>
    upstream(
      res,
      () =>
        clients.release.listReleases({
          portal: req.params.portal,
          day: queryString(req, 'day'),
          pageSize: 0,
        }),
      mapReleaseList,
    ),
  );

  router.get('/portals/:portal/images', (req, res) =>
    upstream(
      res,
      () =>
        clients.image.listImages({
          portal: req.params.portal,
          search: queryString(req, 'search'),
          registryFilter: queryString(req, 'registry_filter'),
          tagTypeFilter: queryString(req, 'tag_type_filter'),
        }),
      r => ({ images: r.images.map(mapImage), totalCount: r.totalCount }),
    ),
  );

  router.get('/portals/:portal/network-flows', (req, res) =>
    upstream(
      res,
      () =>
        clients.netpol.listNetworkPolicies({
          portal: req.params.portal,
          namespace: queryString(req, 'namespace'),
          search: queryString(req, 'search'),
        }),
      mapNetworkFlowGraph,
    ),
  );

  router.get('/portals/:portal/scalers', (req, res) =>
    upstream(
      res,
      () =>
        clients.scaler.listScalers({
          portal: req.params.portal,
          search: queryString(req, 'search'),
          kind: queryString(req, 'kind'),
          failingOnly: queryFlag(req, 'failing_only'),
        }),
      mapScalerList,
    ),
  );

  return router;
}
