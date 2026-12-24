import { create } from '@bufbuild/protobuf';
import { PortalSchema } from './gen/sreportal/v1/portal_pb';
import { ChangeType, ImageSchema } from './gen/sreportal/v1/image_pb';
import { ScalerSchema } from './gen/sreportal/v1/scaler_pb';
import {
  ComponentResourceSchema,
  ComponentStatus,
  IncidentPhase,
  IncidentResourceSchema,
  IncidentSeverity,
  MaintenancePhase,
  MaintenanceResourceSchema,
} from './gen/sreportal/v1/status_pb';
import { FQDNSchema } from './gen/sreportal/v1/dns_pb';
import {
  mapComponent,
  mapFqdn,
  mapImage,
  mapIncident,
  mapMaintenance,
  mapPortal,
  mapScaler,
} from './mappers';

describe('mapPortal', () => {
  test('renames isRemote and keeps optional blocks absent when unset', () => {
    const portal = mapPortal(
      create(PortalSchema, { name: 'main', isRemote: true }),
    );
    expect(portal.remote).toBe(true);
    expect(portal.remoteSync).toBeUndefined();
    expect(portal.features).toBeUndefined();
  });

  test('maps features and remote sync, dropping empty strings', () => {
    const portal = mapPortal(
      create(PortalSchema, {
        name: 'r',
        remoteSync: { remoteTitle: 'Remote', fqdnCount: 2 },
        features: { statusPage: true, imageInventory: true },
      }),
    );
    expect(portal.remoteSync).toEqual({
      lastSyncTime: undefined,
      lastSyncError: undefined,
      remoteTitle: 'Remote',
      fqdnCount: 2,
    });
    expect(portal.features).toMatchObject({
      statusPage: true,
      imageInventory: true,
      dns: false,
    });
  });
});

describe('mapFqdn', () => {
  test('keeps bookmark and origin ref only when present', () => {
    expect(mapFqdn(create(FQDNSchema, { name: 'a' }))).toMatchObject({
      bookmark: undefined,
      originRef: undefined,
      lastSeen: undefined,
    });
    expect(
      mapFqdn(
        create(FQDNSchema, {
          name: 'a',
          bookmark: { url: 'https://a', port: 8443 },
          originRef: { kind: 'DNS', name: 'd', namespace: 'ns' },
        }),
      ),
    ).toMatchObject({
      bookmark: { url: 'https://a', port: 8443 },
      originRef: { kind: 'DNS', name: 'd', namespace: 'ns' },
    });
  });
});

describe('proto enums without a value fall back to a union member', () => {
  test('component status', () => {
    const c = mapComponent(
      create(ComponentResourceSchema, {
        declaredStatus: ComponentStatus.UNSPECIFIED,
        computedStatus: ComponentStatus.MAINTENANCE,
      }),
    );
    expect(c.declaredStatus).toBe('unknown');
    expect(c.computedStatus).toBe('maintenance');
  });

  test('maintenance phase', () => {
    expect(
      mapMaintenance(
        create(MaintenanceResourceSchema, {
          phase: MaintenancePhase.UNSPECIFIED,
        }),
      ).phase,
    ).toBe('upcoming');
    expect(
      mapMaintenance(
        create(MaintenanceResourceSchema, {
          phase: MaintenancePhase.COMPLETED,
        }),
      ).phase,
    ).toBe('completed');
  });

  test('incident phase and severity', () => {
    const unset = mapIncident(create(IncidentResourceSchema, {}));
    expect(unset.severity).toBe('minor');
    expect(unset.currentPhase).toBe('investigating');
    const set = mapIncident(
      create(IncidentResourceSchema, {
        severity: IncidentSeverity.CRITICAL,
        currentPhase: IncidentPhase.IDENTIFIED,
      }),
    );
    expect(set.severity).toBe('critical');
    expect(set.currentPhase).toBe('identified');
  });

  test('image change type', () => {
    expect(mapImage(create(ImageSchema, {})).changeType).toBe('none');
    expect(
      mapImage(create(ImageSchema, { changeType: ChangeType.INJECTED }))
        .changeType,
    ).toBe('injected');
    expect(
      mapImage(create(ImageSchema, { changeType: ChangeType.MUTATED }))
        .changeType,
    ).toBe('mutated');
  });
});

describe('mapScaler', () => {
  test('converts int64 generations and keeps the schedule fields', () => {
    const s = mapScaler(
      create(ScalerSchema, {
        generation: 7n,
        observedGeneration: 7n,
        failing: true,
        scheduleError: 'oops',
        nextTransitionTimezone: 'UTC',
      }),
    );
    expect(s).toMatchObject({
      generation: 7,
      observedGeneration: 7,
      failing: true,
      scheduleError: 'oops',
      nextTransitionTimezone: 'UTC',
      lastTransition: undefined,
      nextTransition: undefined,
    });
  });

  test('normalises unexpected ready and period values', () => {
    const s = mapScaler(
      create(ScalerSchema, { ready: 'weird', periodType: '' }),
    );
    expect(s.ready).toBe('');
    expect(s.periodType).toBe('noaction');
  });
});
