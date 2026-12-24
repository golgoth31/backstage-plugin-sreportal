import { timestampDate } from '@bufbuild/protobuf/wkt';
import type { Timestamp } from '@bufbuild/protobuf/wkt';
import type {
  Alert,
  AlertmanagerResource,
  Bookmark,
  Component,
  ComponentStatus,
  Fqdn,
  Image,
  ImageChangeType,
  Incident,
  IncidentPhase,
  IncidentSeverity,
  Maintenance,
  MaintenancePhase,
  NetworkFlowEdge,
  NetworkFlowEdgeType,
  NetworkFlowGraph,
  NetworkFlowNode,
  NetworkFlowNodeType,
  Portal,
  ReleaseDayList,
  ReleaseEntry,
  ReleaseList,
  Scaler,
  ScalerKind,
  ScalerList,
  ScalerPeriod,
  ScalerPeriodType,
  ScalerReady,
  ScalerResource,
  ScalerStep,
  Silence,
} from '@sreportal/plugin-sreportal-common';
import * as alertmanagerPb from './gen/sreportal/v1/alertmanager_pb';
import * as dnsPb from './gen/sreportal/v1/dns_pb';
import * as imagePb from './gen/sreportal/v1/image_pb';
import * as netpolPb from './gen/sreportal/v1/netpol_pb';
import * as portalPb from './gen/sreportal/v1/portal_pb';
import * as releasePb from './gen/sreportal/v1/release_pb';
import * as scalerPb from './gen/sreportal/v1/scaler_pb';
import * as statusPb from './gen/sreportal/v1/status_pb';

function iso(ts: Timestamp | undefined): string | undefined {
  return ts ? timestampDate(ts).toISOString() : undefined;
}

function optionalString(value: string): string | undefined {
  return value === '' ? undefined : value;
}

export function mapPortal(p: portalPb.Portal): Portal {
  const rs = p.remoteSync;
  const f = p.features;
  return {
    name: p.name,
    title: p.title,
    namespace: p.namespace,
    main: p.main,
    ready: p.ready,
    subPath: p.subPath,
    url: p.url,
    remote: p.isRemote,
    remoteSync: rs && {
      lastSyncTime: optionalString(rs.lastSyncTime),
      lastSyncError: optionalString(rs.lastSyncError),
      remoteTitle: optionalString(rs.remoteTitle),
      fqdnCount: rs.fqdnCount,
    },
    features: f && {
      dns: f.dns,
      releases: f.releases,
      networkPolicy: f.networkPolicy,
      alerts: f.alerts,
      statusPage: f.statusPage,
      imageInventory: f.imageInventory,
      cloudScaler: f.cloudScaler,
    },
  };
}

function mapBookmark(b: dnsPb.Bookmark): Bookmark {
  return {
    scheme: b.scheme,
    port: b.port,
    path: b.path,
    icon: b.icon,
    url: b.url,
  };
}

export function mapFqdn(f: dnsPb.FQDN): Fqdn {
  return {
    name: f.name,
    source: f.source,
    groups: [...f.groups],
    description: f.description,
    recordType: f.recordType,
    targets: [...f.targets],
    lastSeen: iso(f.lastSeen),
    originRef: f.originRef && {
      kind: f.originRef.kind,
      namespace: f.originRef.namespace,
      name: f.originRef.name,
    },
    syncStatus: f.syncStatus,
    portals: [...f.portals],
    bookmark: f.bookmark && mapBookmark(f.bookmark),
  };
}

function mapAlert(a: alertmanagerPb.Alert): Alert {
  return {
    fingerprint: a.fingerprint,
    labels: { ...a.labels },
    annotations: { ...a.annotations },
    state: a.state,
    startsAt: iso(a.startsAt),
    endsAt: iso(a.endsAt),
    updatedAt: iso(a.updatedAt),
    receivers: [...a.receivers],
    silencedBy: [...a.silencedBy],
  };
}

function mapSilence(s: alertmanagerPb.Silence): Silence {
  return {
    id: s.id,
    matchers: s.matchers.map(m => ({
      name: m.name,
      value: m.value,
      isRegex: m.isRegex,
    })),
    startsAt: iso(s.startsAt),
    endsAt: iso(s.endsAt),
    status: s.status,
    createdBy: s.createdBy,
    comment: s.comment,
    updatedAt: iso(s.updatedAt),
  };
}

export function mapAlertmanager(
  a: alertmanagerPb.AlertmanagerResource,
): AlertmanagerResource {
  return {
    name: a.name,
    namespace: a.namespace,
    portalRef: a.portalRef,
    localUrl: a.localUrl,
    remoteUrl: a.remoteUrl,
    alerts: a.alerts.map(mapAlert),
    silences: a.silences.map(mapSilence),
    lastReconcileTime: iso(a.lastReconcileTime),
    ready: a.ready,
  };
}

const COMPONENT_STATUS: Record<statusPb.ComponentStatus, ComponentStatus> = {
  [statusPb.ComponentStatus.UNSPECIFIED]: 'unknown',
  [statusPb.ComponentStatus.OPERATIONAL]: 'operational',
  [statusPb.ComponentStatus.DEGRADED]: 'degraded',
  [statusPb.ComponentStatus.PARTIAL_OUTAGE]: 'partial_outage',
  [statusPb.ComponentStatus.MAJOR_OUTAGE]: 'major_outage',
  [statusPb.ComponentStatus.UNKNOWN]: 'unknown',
  [statusPb.ComponentStatus.MAINTENANCE]: 'maintenance',
};

const MAINTENANCE_PHASE: Record<statusPb.MaintenancePhase, MaintenancePhase> = {
  [statusPb.MaintenancePhase.UNSPECIFIED]: 'upcoming',
  [statusPb.MaintenancePhase.UPCOMING]: 'upcoming',
  [statusPb.MaintenancePhase.IN_PROGRESS]: 'in_progress',
  [statusPb.MaintenancePhase.COMPLETED]: 'completed',
};

const INCIDENT_PHASE: Record<statusPb.IncidentPhase, IncidentPhase> = {
  [statusPb.IncidentPhase.UNSPECIFIED]: 'investigating',
  [statusPb.IncidentPhase.INVESTIGATING]: 'investigating',
  [statusPb.IncidentPhase.IDENTIFIED]: 'identified',
  [statusPb.IncidentPhase.MONITORING]: 'monitoring',
  [statusPb.IncidentPhase.RESOLVED]: 'resolved',
};

const INCIDENT_SEVERITY: Record<statusPb.IncidentSeverity, IncidentSeverity> = {
  [statusPb.IncidentSeverity.UNSPECIFIED]: 'minor',
  [statusPb.IncidentSeverity.CRITICAL]: 'critical',
  [statusPb.IncidentSeverity.MAJOR]: 'major',
  [statusPb.IncidentSeverity.MINOR]: 'minor',
};

function mapComponentStatus(s: statusPb.ComponentStatus): ComponentStatus {
  return COMPONENT_STATUS[s] ?? 'unknown';
}

function mapIncidentPhase(p: statusPb.IncidentPhase): IncidentPhase {
  return INCIDENT_PHASE[p] ?? 'investigating';
}

export function mapComponent(c: statusPb.ComponentResource): Component {
  return {
    name: c.name,
    displayName: c.displayName,
    description: c.description,
    group: c.group,
    link: c.link,
    portalRef: c.portalRef,
    declaredStatus: mapComponentStatus(c.declaredStatus),
    computedStatus: mapComponentStatus(c.computedStatus),
    activeIncidents: c.activeIncidents,
    lastStatusChange: iso(c.lastStatusChange),
    dailyWorstStatus: c.dailyWorstStatus.map(d => ({
      date: d.date,
      worstStatus: mapComponentStatus(d.worstStatus),
    })),
  };
}

export function mapMaintenance(m: statusPb.MaintenanceResource): Maintenance {
  return {
    name: m.name,
    title: m.title,
    description: m.description,
    portalRef: m.portalRef,
    components: [...m.components],
    scheduledStart: iso(m.scheduledStart),
    scheduledEnd: iso(m.scheduledEnd),
    affectedStatus: m.affectedStatus,
    phase: MAINTENANCE_PHASE[m.phase] ?? 'upcoming',
  };
}

export function mapIncident(i: statusPb.IncidentResource): Incident {
  return {
    name: i.name,
    title: i.title,
    portalRef: i.portalRef,
    components: [...i.components],
    severity: INCIDENT_SEVERITY[i.severity] ?? 'minor',
    currentPhase: mapIncidentPhase(i.currentPhase),
    updates: i.updates.map(u => ({
      timestamp: iso(u.timestamp),
      phase: mapIncidentPhase(u.phase),
      message: u.message,
    })),
    startedAt: iso(i.startedAt),
    resolvedAt: iso(i.resolvedAt),
    durationMinutes: i.durationMinutes,
  };
}

function mapReleaseEntry(e: releasePb.ReleaseEntry): ReleaseEntry {
  return {
    type: e.type,
    version: e.version,
    origin: e.origin,
    date: iso(e.date),
    author: e.author,
    message: e.message,
    link: e.link,
    portal: e.portal,
  };
}

export function mapReleaseList(r: releasePb.ListReleasesResponse): ReleaseList {
  return {
    day: r.day,
    entries: r.entries.map(mapReleaseEntry),
    previousDay: r.previousDay,
    nextDay: r.nextDay,
  };
}

export function mapReleaseDays(
  r: releasePb.ListReleaseDaysResponse,
): ReleaseDayList {
  return {
    days: [...r.days],
    ttlDays: r.ttlDays,
    types: r.types.map(t => ({ name: t.name, color: t.color })),
  };
}

const IMAGE_CHANGE_TYPE: Record<imagePb.ChangeType, ImageChangeType> = {
  [imagePb.ChangeType.UNSPECIFIED]: 'none',
  [imagePb.ChangeType.NONE]: 'none',
  [imagePb.ChangeType.MUTATED]: 'mutated',
  [imagePb.ChangeType.INJECTED]: 'injected',
};

export function mapImage(i: imagePb.Image): Image {
  return {
    registry: i.registry,
    repository: i.repository,
    tag: i.tag,
    tagType: i.tagType,
    workloads: i.workloads.map(w => ({
      kind: w.kind,
      namespace: w.namespace,
      name: w.name,
      container: w.container,
      source: w.source,
    })),
    latestVersion: i.latestVersion,
    latestCheckedAt: iso(i.latestCheckedAt),
    latestError: i.latestError,
    upgradeAvailable: i.upgradeAvailable,
    changeType: IMAGE_CHANGE_TYPE[i.changeType] ?? 'none',
    originalImage: i.originalImage,
    mutatedImage: i.mutatedImage,
  };
}

function mapNode(n: netpolPb.NetpolNode): NetworkFlowNode {
  return {
    id: n.id,
    label: n.label,
    namespace: n.namespace,
    nodeType: n.nodeType as NetworkFlowNodeType,
    group: n.group,
  };
}

function mapEdge(e: netpolPb.NetpolEdge): NetworkFlowEdge {
  return {
    from: e.from,
    to: e.to,
    edgeType: e.edgeType as NetworkFlowEdgeType,
    used: e.used,
    evaluated: e.evaluated,
  };
}

export function mapNetworkFlowGraph(
  r: netpolPb.ListNetworkPoliciesResponse,
): NetworkFlowGraph {
  return { nodes: r.nodes.map(mapNode), edges: r.edges.map(mapEdge) };
}

const PERIOD_TYPES: readonly string[] = ['up', 'down', 'noaction'];
const READY_VALUES: readonly string[] = ['True', 'False', 'Unknown'];

function mapReady(value: string): ScalerReady {
  return READY_VALUES.includes(value) ? (value as ScalerReady) : '';
}

function mapPeriodType(value: string): ScalerPeriodType {
  return (
    PERIOD_TYPES.includes(value) ? value : 'noaction'
  ) as ScalerPeriodType;
}

function mapScalerResource(r: scalerPb.ScalerResource): ScalerResource {
  return {
    kind: r.kind,
    namespace: r.namespace,
    name: r.name,
    detail: r.detail,
  };
}

function mapScalerPeriod(p: scalerPb.ScalerPeriod): ScalerPeriod {
  return {
    name: p.name,
    type: mapPeriodType(p.type),
    timezone: p.timezone,
    recurring: p.recurring,
    days: [...p.days],
    start: p.start,
    end: p.end,
    once: p.once,
    reverse: p.reverse,
    gracePeriod: p.gracePeriod,
    approximate: p.approximate,
  };
}

function mapScalerStep(s: scalerPb.ScalerStep): ScalerStep {
  return {
    name: s.name,
    kind: s.kind,
    periodType: mapPeriodType(s.periodType),
    periodName: s.periodName,
    ready: mapReady(s.ready),
    successCount: s.successCount,
    failedCount: s.failedCount,
    failed: s.failed.map(mapScalerResource),
  };
}

export function mapScaler(s: scalerPb.Scaler): Scaler {
  return {
    portal: s.portal,
    kind: s.kind as ScalerKind,
    name: s.name,
    uid: s.uid,
    dryRun: s.dryRun,
    stale: s.stale,
    approximate: s.approximate,
    // int64 fields arrive as bigint; the common type is a plain number.
    generation: Number(s.generation),
    observedGeneration: Number(s.observedGeneration),
    ready: mapReady(s.ready),
    readyReason: s.readyReason,
    readyMessage: s.readyMessage,
    periodType: mapPeriodType(s.periodType),
    periodName: s.periodName,
    lastTransition: iso(s.lastTransition),
    nextTransition: iso(s.nextTransition),
    nextTransitionTimezone: s.nextTransitionTimezone,
    inWindow: s.inWindow,
    resourceTypes: [...s.resourceTypes],
    namespaces: [...s.namespaces],
    excludeNamespaces: [...s.excludeNamespaces],
    projectId: s.projectId,
    region: s.region,
    periods: s.periods.map(mapScalerPeriod),
    success: s.success.map(mapScalerResource),
    failed: s.failed.map(mapScalerResource),
    steps: s.steps.map(mapScalerStep),
    successCount: s.successCount,
    failedCount: s.failedCount,
    scheduleError: s.scheduleError,
    failing: s.failing,
  };
}

export function mapScalerList(r: scalerPb.ListScalersResponse): ScalerList {
  return {
    scalers: r.scalers.map(mapScaler),
    syncError: r.syncError,
    lastSynced: iso(r.lastSynced),
  };
}
