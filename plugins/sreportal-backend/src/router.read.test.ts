import {
  create,
  type DescMessage,
  type MessageInitShape,
} from '@bufbuild/protobuf';
import { timestampFromDate } from '@bufbuild/protobuf/wkt';
import { Code, ConnectError } from '@connectrpc/connect';
import express from 'express';
import request from 'supertest';
import { ListAlertsResponseSchema } from './gen/sreportal/v1/alertmanager_pb';
import { ListFQDNsResponseSchema } from './gen/sreportal/v1/dns_pb';
import { ListImagesResponseSchema } from './gen/sreportal/v1/image_pb';
import { ListNetworkPoliciesResponseSchema } from './gen/sreportal/v1/netpol_pb';
import { ListPortalsResponseSchema } from './gen/sreportal/v1/portal_pb';
import {
  ListReleaseDaysResponseSchema,
  ListReleasesResponseSchema,
} from './gen/sreportal/v1/release_pb';
import { ListScalersResponseSchema } from './gen/sreportal/v1/scaler_pb';
import {
  ComponentStatus,
  IncidentPhase,
  IncidentSeverity,
  ListComponentsResponseSchema,
  ListIncidentsResponseSchema,
  ListMaintenancesResponseSchema,
  MaintenancePhase,
} from './gen/sreportal/v1/status_pb';
import { createRouter, type SreportalClients } from './router';

function reply<D extends DescMessage>(
  schema: D,
  init?: MessageInitShape<D>,
): Promise<unknown> {
  return Promise.resolve(create(schema, init));
}

function makeFakeConnect() {
  return {
    listPortals: jest.fn(() => reply(ListPortalsResponseSchema)),
    listFqdns: jest.fn(() => reply(ListFQDNsResponseSchema)),
    listAlerts: jest.fn(() => reply(ListAlertsResponseSchema)),
    listComponents: jest.fn(() => reply(ListComponentsResponseSchema)),
    listMaintenances: jest.fn(() => reply(ListMaintenancesResponseSchema)),
    listIncidents: jest.fn(() => reply(ListIncidentsResponseSchema)),
    listReleaseDays: jest.fn(() => reply(ListReleaseDaysResponseSchema)),
    listReleases: jest.fn(() => reply(ListReleasesResponseSchema)),
    listImages: jest.fn(() => reply(ListImagesResponseSchema)),
    listNetworkPolicies: jest.fn(() =>
      reply(ListNetworkPoliciesResponseSchema),
    ),
    listScalers: jest.fn(() => reply(ListScalersResponseSchema)),
  };
}

describe('read routes', () => {
  let fakeConnect: ReturnType<typeof makeFakeConnect>;
  let app: express.Express;

  beforeEach(async () => {
    fakeConnect = makeFakeConnect();
    const clients = {
      portal: { listPortals: fakeConnect.listPortals },
      dns: { listFQDNs: fakeConnect.listFqdns },
      alertmanager: { listAlerts: fakeConnect.listAlerts },
      status: {
        listComponents: fakeConnect.listComponents,
        listMaintenances: fakeConnect.listMaintenances,
        listIncidents: fakeConnect.listIncidents,
      },
      release: {
        listReleaseDays: fakeConnect.listReleaseDays,
        listReleases: fakeConnect.listReleases,
      },
      image: { listImages: fakeConnect.listImages },
      netpol: { listNetworkPolicies: fakeConnect.listNetworkPolicies },
      scaler: { listScalers: fakeConnect.listScalers },
    } as unknown as SreportalClients;

    app = express();
    app.use(
      await createRouter({
        config: { baseUrl: 'http://sreportal.invalid' },
        clients,
      }),
    );
  });

  // Authentication is enforced by the Backstage http router in front of this
  // router (see plugin.test.ts), so the harness only needs a plain GET.
  const authedGet = (path: string) => request(app).get(path);

  test('GET /portals maps ListPortals', async () => {
    fakeConnect.listPortals.mockResolvedValue(
      create(ListPortalsResponseSchema, {
        portals: [
          {
            name: 'main',
            title: 'Main',
            main: true,
            ready: true,
            subPath: 'main',
            namespace: 'sreportal',
            isRemote: true,
            url: 'https://remote.example.com',
            remoteSync: {
              lastSyncTime: '2026-12-24T00:00:00Z',
              lastSyncError: '',
              remoteTitle: 'Remote',
              fqdnCount: 4,
            },
            features: { dns: true, cloudScaler: true, networkPolicy: true },
          },
        ],
      }),
    );
    const res = await authedGet('/portals');
    expect(res.status).toBe(200);
    expect(res.body.portals[0].name).toBe('main');
    expect(res.body.portals[0].remote).toBe(true);
    expect(res.body.portals[0].remoteSync).toEqual({
      lastSyncTime: '2026-12-24T00:00:00Z',
      remoteTitle: 'Remote',
      fqdnCount: 4,
    });
    expect(res.body.portals[0].features).toMatchObject({
      dns: true,
      cloudScaler: true,
      networkPolicy: true,
      releases: false,
    });
    expect(fakeConnect.listPortals).toHaveBeenCalledWith({ namespace: '' });
  });

  test('GET /portals/main/fqdns requests page_size 0', async () => {
    fakeConnect.listFqdns.mockResolvedValue(
      create(ListFQDNsResponseSchema, {
        totalSize: 1,
        fqdns: [
          {
            name: 'grafana.example.com',
            source: 'external-dns',
            groups: ['Monitoring'],
            recordType: 'A',
            targets: ['10.0.0.1'],
            portals: ['main'],
            syncStatus: 'sync',
            lastSeen: timestampFromDate(new Date('2026-12-24T01:00:00Z')),
            bookmark: {
              scheme: 'https',
              port: 443,
              path: '/d',
              icon: 'chart',
              url: 'https://grafana.example.com/d',
            },
          },
        ],
      }),
    );
    const res = await authedGet(
      '/portals/main/fqdns?search=grafana&namespace=ops&source=manual',
    );
    expect(res.status).toBe(200);
    expect(fakeConnect.listFqdns).toHaveBeenCalledWith(
      expect.objectContaining({
        portal: 'main',
        search: 'grafana',
        namespace: 'ops',
        source: 'manual',
        pageSize: 0,
      }),
    );
    expect(res.body.totalSize).toBe(1);
    expect(res.body.fqdns[0]).toMatchObject({
      name: 'grafana.example.com',
      recordType: 'A',
      lastSeen: '2026-12-24T01:00:00.000Z',
      bookmark: { icon: 'chart', url: 'https://grafana.example.com/d' },
    });
  });

  test('GET /portals/main/alerts maps ListAlerts and forwards filters', async () => {
    fakeConnect.listAlerts.mockResolvedValue(
      create(ListAlertsResponseSchema, {
        alertmanagers: [
          {
            name: 'am',
            portalRef: 'main',
            ready: true,
            alerts: [
              {
                fingerprint: 'abc',
                labels: { alertname: 'HighLoad' },
                state: 'active',
                receivers: ['slack'],
              },
            ],
            silences: [
              {
                id: 's1',
                matchers: [{ name: 'a', value: 'b', isRegex: true }],
              },
            ],
          },
        ],
      }),
    );
    const res = await authedGet(
      '/portals/main/alerts?search=load&namespace=mon&state=active',
    );
    expect(res.status).toBe(200);
    expect(fakeConnect.listAlerts).toHaveBeenCalledWith({
      portal: 'main',
      search: 'load',
      namespace: 'mon',
      state: 'active',
    });
    const am = res.body.alertmanagers[0];
    expect(am.portalRef).toBe('main');
    expect(am.alerts[0].labels).toEqual({ alertname: 'HighLoad' });
    expect(am.silences[0].matchers[0].isRegex).toBe(true);
  });

  test('status routes send portal_ref', async () => {
    await authedGet('/portals/main/components');
    expect(fakeConnect.listComponents).toHaveBeenCalledWith(
      expect.objectContaining({ portalRef: 'main' }),
    );
    await authedGet('/portals/main/maintenances');
    expect(fakeConnect.listMaintenances).toHaveBeenCalledWith(
      expect.objectContaining({ portalRef: 'main' }),
    );
    await authedGet('/portals/main/incidents');
    expect(fakeConnect.listIncidents).toHaveBeenCalledWith(
      expect.objectContaining({ portalRef: 'main' }),
    );
  });

  test('GET /portals/main/components maps statuses and forwards group', async () => {
    fakeConnect.listComponents.mockResolvedValue(
      create(ListComponentsResponseSchema, {
        components: [
          {
            name: 'api',
            portalRef: 'main',
            declaredStatus: ComponentStatus.UNSPECIFIED,
            computedStatus: ComponentStatus.PARTIAL_OUTAGE,
            dailyWorstStatus: [
              { date: '2026-12-24', worstStatus: ComponentStatus.OPERATIONAL },
            ],
          },
        ],
      }),
    );
    const res = await authedGet('/portals/main/components?group=Core');
    expect(res.status).toBe(200);
    expect(fakeConnect.listComponents).toHaveBeenCalledWith({
      portalRef: 'main',
      group: 'Core',
    });
    expect(res.body.components[0]).toMatchObject({
      declaredStatus: 'unknown',
      computedStatus: 'partial_outage',
      dailyWorstStatus: [{ date: '2026-12-24', worstStatus: 'operational' }],
    });
  });

  test('GET /portals/main/maintenances maps phase and forwards the phase filter', async () => {
    fakeConnect.listMaintenances.mockResolvedValue(
      create(ListMaintenancesResponseSchema, {
        maintenances: [
          { name: 'm1', phase: MaintenancePhase.UNSPECIFIED },
          { name: 'm2', phase: MaintenancePhase.IN_PROGRESS },
        ],
      }),
    );
    const res = await authedGet('/portals/main/maintenances?phase=in_progress');
    expect(res.status).toBe(200);
    expect(fakeConnect.listMaintenances).toHaveBeenCalledWith({
      portalRef: 'main',
      phase: MaintenancePhase.IN_PROGRESS,
    });
    expect(
      res.body.maintenances.map((m: { phase: string }) => m.phase),
    ).toEqual(['upcoming', 'in_progress']);
  });

  test('GET /portals/main/incidents maps enums and forwards the phase filter', async () => {
    fakeConnect.listIncidents.mockResolvedValue(
      create(ListIncidentsResponseSchema, {
        incidents: [
          {
            name: 'i1',
            severity: IncidentSeverity.UNSPECIFIED,
            currentPhase: IncidentPhase.UNSPECIFIED,
            updates: [{ phase: IncidentPhase.RESOLVED, message: 'done' }],
            durationMinutes: 12,
          },
        ],
      }),
    );
    const res = await authedGet('/portals/main/incidents?phase=monitoring');
    expect(res.status).toBe(200);
    expect(fakeConnect.listIncidents).toHaveBeenCalledWith({
      portalRef: 'main',
      phase: IncidentPhase.MONITORING,
    });
    expect(res.body.incidents[0]).toMatchObject({
      severity: 'minor',
      currentPhase: 'investigating',
      updates: [{ phase: 'resolved', message: 'done' }],
      durationMinutes: 12,
    });
  });

  test('an unknown phase filter returns 400 without calling SRE Portal', async () => {
    const res = await authedGet('/portals/main/incidents?phase=bogus');
    expect(res.status).toBe(400);
    expect(fakeConnect.listIncidents).not.toHaveBeenCalled();
    const res2 = await authedGet('/portals/main/maintenances?phase=toString');
    expect(res2.status).toBe(400);
    expect(fakeConnect.listMaintenances).not.toHaveBeenCalled();
  });

  test('GET /portals/main/releases/days maps ListReleaseDays', async () => {
    fakeConnect.listReleaseDays.mockResolvedValue(
      create(ListReleaseDaysResponseSchema, {
        days: ['2026-12-23', '2026-12-24'],
        ttlDays: 30,
        types: [{ name: 'deploy', color: '#3b82f6' }],
      }),
    );
    const res = await authedGet('/portals/main/releases/days');
    expect(res.status).toBe(200);
    expect(fakeConnect.listReleaseDays).toHaveBeenCalledWith({
      portal: 'main',
    });
    expect(res.body).toEqual({
      days: ['2026-12-23', '2026-12-24'],
      ttlDays: 30,
      types: [{ name: 'deploy', color: '#3b82f6' }],
    });
  });

  test('GET /portals/main/releases requests page_size 0 for the given day', async () => {
    fakeConnect.listReleases.mockResolvedValue(
      create(ListReleasesResponseSchema, {
        day: '2026-12-24',
        previousDay: '2026-12-23',
        entries: [
          {
            type: 'deploy',
            version: 'v1.2.3',
            portal: 'main',
            date: timestampFromDate(new Date('2026-12-24T08:00:00Z')),
          },
        ],
      }),
    );
    const res = await authedGet('/portals/main/releases?day=2026-12-24');
    expect(res.status).toBe(200);
    expect(fakeConnect.listReleases).toHaveBeenCalledWith({
      portal: 'main',
      day: '2026-12-24',
      pageSize: 0,
    });
    expect(res.body).toMatchObject({
      day: '2026-12-24',
      previousDay: '2026-12-23',
      nextDay: '',
      entries: [
        { version: 'v1.2.3', date: '2026-12-24T08:00:00.000Z', portal: 'main' },
      ],
    });
  });

  test('GET /portals/main/images maps changeType and forwards filters', async () => {
    fakeConnect.listImages.mockResolvedValue(
      create(ListImagesResponseSchema, {
        totalCount: 1,
        images: [
          {
            registry: 'ghcr.io',
            repository: 'org/app',
            tag: '1.0.0',
            tagType: 'semver',
            upgradeAvailable: true,
            workloads: [{ kind: 'Deployment', name: 'app', source: 'spec' }],
          },
        ],
      }),
    );
    const res = await authedGet(
      '/portals/main/images?search=app&registry_filter=ghcr.io&tag_type_filter=semver',
    );
    expect(res.status).toBe(200);
    expect(fakeConnect.listImages).toHaveBeenCalledWith({
      portal: 'main',
      search: 'app',
      registryFilter: 'ghcr.io',
      tagTypeFilter: 'semver',
    });
    expect(res.body.totalCount).toBe(1);
    expect(res.body.images[0]).toMatchObject({
      repository: 'org/app',
      upgradeAvailable: true,
      changeType: 'none',
      workloads: [{ kind: 'Deployment', source: 'spec' }],
    });
  });

  test('GET /portals/main/network-flows maps nodes and edges', async () => {
    fakeConnect.listNetworkPolicies.mockResolvedValue(
      create(ListNetworkPoliciesResponseSchema, {
        nodes: [
          {
            id: 'ns/api',
            label: 'api',
            namespace: 'ns',
            nodeType: 'service',
            group: 'core',
          },
        ],
        edges: [
          {
            from: 'ns/api',
            to: 'ns/db',
            edgeType: 'database',
            used: true,
            evaluated: true,
          },
        ],
      }),
    );
    const res = await authedGet(
      '/portals/main/network-flows?namespace=ns&search=api',
    );
    expect(res.status).toBe(200);
    expect(fakeConnect.listNetworkPolicies).toHaveBeenCalledWith({
      portal: 'main',
      namespace: 'ns',
      search: 'api',
    });
    expect(res.body).toEqual({
      nodes: [
        {
          id: 'ns/api',
          label: 'api',
          namespace: 'ns',
          nodeType: 'service',
          group: 'core',
        },
      ],
      edges: [
        {
          from: 'ns/api',
          to: 'ns/db',
          edgeType: 'database',
          used: true,
          evaluated: true,
        },
      ],
    });
  });

  test('GET /portals/main/scalers maps scaler fields and forwards filters', async () => {
    fakeConnect.listScalers.mockResolvedValue(
      create(ListScalersResponseSchema, {
        syncError: 'stale',
        lastSynced: timestampFromDate(new Date('2026-12-24T00:30:00Z')),
        scalers: [
          {
            portal: 'main',
            kind: 'K8s',
            name: 'night',
            generation: 3n,
            observedGeneration: 2n,
            ready: 'False',
            periodType: 'down',
            nextTransition: timestampFromDate(new Date('2026-12-24T06:00:00Z')),
            nextTransitionTimezone: 'Europe/Paris',
            scheduleError: 'bad cron',
            failing: true,
          },
        ],
      }),
    );
    const res = await authedGet(
      '/portals/main/scalers?search=night&kind=K8s&failing_only=true',
    );
    expect(res.status).toBe(200);
    expect(fakeConnect.listScalers).toHaveBeenCalledWith({
      portal: 'main',
      search: 'night',
      kind: 'K8s',
      failingOnly: true,
    });
    expect(res.body.syncError).toBe('stale');
    expect(res.body.lastSynced).toBe('2026-12-24T00:30:00.000Z');
    expect(res.body.scalers[0]).toMatchObject({
      generation: 3,
      observedGeneration: 2,
      ready: 'False',
      periodType: 'down',
      nextTransition: '2026-12-24T06:00:00.000Z',
      nextTransitionTimezone: 'Europe/Paris',
      scheduleError: 'bad cron',
      failing: true,
    });
  });

  test('failing_only defaults to false', async () => {
    await authedGet('/portals/main/scalers');
    expect(fakeConnect.listScalers).toHaveBeenCalledWith(
      expect.objectContaining({ failingOnly: false }),
    );
  });

  test('upstream failure returns 502', async () => {
    fakeConnect.listPortals.mockRejectedValue(
      new Error('connect ECONNREFUSED'),
    );
    const res = await authedGet('/portals');
    expect(res.status).toBe(502);
    expect(res.body.error).toBe('SRE Portal is unavailable');
  });

  test.each([
    '/portals/main/fqdns',
    '/portals/main/alerts',
    '/portals/main/components',
    '/portals/main/maintenances',
    '/portals/main/incidents',
    '/portals/main/releases/days',
    '/portals/main/releases',
    '/portals/main/images',
    '/portals/main/network-flows',
    '/portals/main/scalers',
  ])('upstream failure on %s returns 502', async path => {
    for (const fn of Object.values(fakeConnect)) {
      fn.mockRejectedValue(new Error('connect ECONNREFUSED'));
    }
    const res = await authedGet(path);
    expect(res.status).toBe(502);
    expect(res.body).toEqual({ error: 'SRE Portal is unavailable' });
  });

  test('a Connect internal error caused by a network failure returns 502', async () => {
    const cause = Object.assign(new Error('connect ECONNREFUSED'), {
      code: 'ECONNREFUSED',
    });
    fakeConnect.listPortals.mockRejectedValue(
      new ConnectError(
        'connect ECONNREFUSED',
        Code.Internal,
        undefined,
        undefined,
        cause,
      ),
    );
    const res = await authedGet('/portals');
    expect(res.status).toBe(502);
    expect(res.body).toEqual({ error: 'SRE Portal is unavailable' });
  });

  test('Connect unavailable returns 502', async () => {
    fakeConnect.listPortals.mockRejectedValue(
      new ConnectError('connection refused', Code.Unavailable),
    );
    const res = await authedGet('/portals');
    expect(res.status).toBe(502);
    expect(res.body).toEqual({ error: 'SRE Portal is unavailable' });
  });

  test.each([
    [Code.InvalidArgument, 400],
    [Code.FailedPrecondition, 400],
    [Code.OutOfRange, 400],
    [Code.Unauthenticated, 401],
    [Code.PermissionDenied, 403],
    [Code.NotFound, 404],
    [Code.AlreadyExists, 409],
    [Code.Aborted, 409],
    [Code.ResourceExhausted, 429],
    [Code.Unimplemented, 501],
    [Code.DeadlineExceeded, 504],
    [Code.Internal, 500],
    [Code.Unknown, 500],
  ])(
    'Connect code %s returns HTTP %s with the Connect message',
    async (code, status) => {
      fakeConnect.listFqdns.mockRejectedValue(
        new ConnectError('portal "ghost" rejected', code),
      );
      const res = await authedGet('/portals/ghost/fqdns');
      expect(res.status).toBe(status);
      expect(res.body).toEqual({ error: 'portal "ghost" rejected' });
    },
  );

  test('not_found returns 404 with the Connect message', async () => {
    fakeConnect.listComponents.mockRejectedValue(
      new ConnectError('portal "ghost" not found', Code.NotFound),
    );
    const res = await authedGet('/portals/ghost/components');
    expect(res.status).toBe(404);
    expect(res.body.error).toBe('portal "ghost" not found');
  });

  test('invalid_argument returns 400 with the Connect message', async () => {
    fakeConnect.listReleases.mockRejectedValue(
      new ConnectError('invalid day "tomorrow"', Code.InvalidArgument),
    );
    const res = await authedGet('/portals/main/releases?day=tomorrow');
    expect(res.status).toBe(400);
    expect(res.body.error).toBe('invalid day "tomorrow"');
  });

  test('a mapping failure after a successful RPC returns 500, not 502', async () => {
    fakeConnect.listPortals.mockResolvedValue({ portals: [null] });
    const res = await authedGet('/portals');
    expect(res.status).toBe(500);
  });
});
