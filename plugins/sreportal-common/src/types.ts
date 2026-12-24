/**
 * Normalized SRE Portal read models.
 *
 * Field names are camelCase, timestamps are RFC3339 strings, and proto enums
 * are lowercase string unions without the proto prefix. They are derived from
 * the vendored `proto/sreportal/v1` messages.
 *
 * @packageDocumentation
 */

/** @public */
export type PortalFeatures = {
  dns: boolean;
  releases: boolean;
  networkPolicy: boolean;
  alerts: boolean;
  statusPage: boolean;
  imageInventory: boolean;
  cloudScaler: boolean;
};

/** @public */
export type RemoteSyncStatus = {
  lastSyncTime?: string;
  lastSyncError?: string;
  remoteTitle?: string;
  fqdnCount: number;
};

/** @public */
export type Portal = {
  /** Portal resource `metadata.name`, used in routes and RPC filters. */
  name: string;
  title: string;
  namespace: string;
  main: boolean;
  ready: boolean;
  subPath: string;
  /** URL of a remote portal, empty for local portals. */
  url: string;
  remote: boolean;
  remoteSync?: RemoteSyncStatus;
  /** Absent when SRE Portal does not report feature toggles. */
  features?: PortalFeatures;
};

/** @public */
export type Bookmark = {
  scheme: string;
  port: number;
  path: string;
  icon: string;
  url: string;
};

/** @public */
export type OriginResourceRef = {
  kind: string;
  namespace: string;
  name: string;
};

/** @public */
export type Fqdn = {
  name: string;
  source: string;
  groups: string[];
  description: string;
  recordType: string;
  targets: string[];
  lastSeen?: string;
  originRef?: OriginResourceRef;
  syncStatus: string;
  portals: string[];
  bookmark?: Bookmark;
};

/** @public */
export type AlertMatcher = {
  name: string;
  value: string;
  isRegex: boolean;
};

/** @public */
export type Silence = {
  id: string;
  matchers: AlertMatcher[];
  startsAt?: string;
  endsAt?: string;
  status: string;
  createdBy: string;
  comment: string;
  updatedAt?: string;
};

/** @public */
export type Alert = {
  fingerprint: string;
  labels: Record<string, string>;
  annotations: Record<string, string>;
  state: string;
  startsAt?: string;
  endsAt?: string;
  updatedAt?: string;
  receivers: string[];
  silencedBy: string[];
};

/** @public */
export type AlertmanagerResource = {
  name: string;
  namespace: string;
  portalRef: string;
  localUrl: string;
  remoteUrl: string;
  alerts: Alert[];
  silences: Silence[];
  lastReconcileTime?: string;
  ready: boolean;
};

/** @public */
export type ComponentStatus =
  | 'operational'
  | 'degraded'
  | 'partial_outage'
  | 'major_outage'
  | 'unknown'
  | 'maintenance';

/** @public */
export type DailyComponentStatus = {
  /** UTC calendar day, YYYY-MM-DD. */
  date: string;
  worstStatus: ComponentStatus;
};

/** Status page component. @public */
export type Component = {
  name: string;
  displayName: string;
  description: string;
  group: string;
  link: string;
  portalRef: string;
  declaredStatus: ComponentStatus;
  computedStatus: ComponentStatus;
  activeIncidents: number;
  lastStatusChange?: string;
  dailyWorstStatus: DailyComponentStatus[];
};

/** @public */
export type MaintenancePhase = 'upcoming' | 'in_progress' | 'completed';

/** @public */
export type Maintenance = {
  name: string;
  title: string;
  description: string;
  portalRef: string;
  components: string[];
  scheduledStart?: string;
  scheduledEnd?: string;
  affectedStatus: string;
  phase: MaintenancePhase;
};

/** @public */
export type IncidentPhase =
  | 'investigating'
  | 'identified'
  | 'monitoring'
  | 'resolved';

/** @public */
export type IncidentSeverity = 'critical' | 'major' | 'minor';

/** @public */
export type IncidentUpdate = {
  timestamp?: string;
  phase: IncidentPhase;
  message: string;
};

/** @public */
export type Incident = {
  name: string;
  title: string;
  portalRef: string;
  components: string[];
  severity: IncidentSeverity;
  currentPhase: IncidentPhase;
  updates: IncidentUpdate[];
  startedAt?: string;
  resolvedAt?: string;
  durationMinutes: number;
};

/** A single release event. @public */
export type ReleaseEntry = {
  type: string;
  version: string;
  origin: string;
  date?: string;
  author: string;
  message: string;
  link: string;
  portal: string;
};

/** Release entries for one day, with neighbouring days that have releases. @public */
export type ReleaseList = {
  /** YYYY-MM-DD of the returned entries. */
  day: string;
  entries: ReleaseEntry[];
  /** YYYY-MM-DD of the previous day with releases, empty if none. */
  previousDay: string;
  /** YYYY-MM-DD of the next day with releases, empty if none. */
  nextDay: string;
};

/** @public */
export type ReleaseTypeConfig = {
  name: string;
  /** CSS color value, for example `#3b82f6`. */
  color: string;
};

/** Days that have releases, the retention window, and configured types. @public */
export type ReleaseDayList = {
  /** Sorted YYYY-MM-DD strings. */
  days: string[];
  ttlDays: number;
  types: ReleaseTypeConfig[];
};

/** @public */
export type ImageChangeType = 'none' | 'mutated' | 'injected';

/** @public */
export type WorkloadRef = {
  kind: string;
  namespace: string;
  name: string;
  container: string;
  /** `spec` when declared in the workload template, `pod` when only observed. */
  source: string;
};

/** @public */
export type Image = {
  registry: string;
  repository: string;
  tag: string;
  tagType: string;
  workloads: WorkloadRef[];
  latestVersion: string;
  latestCheckedAt?: string;
  latestError: string;
  upgradeAvailable: boolean;
  changeType: ImageChangeType;
  originalImage: string;
  mutatedImage: string;
};

/** @public */
export type NetworkFlowNodeType = 'service' | 'cron' | 'database' | 'external';

/** @public */
export type NetworkFlowEdgeType =
  | 'internal'
  | 'cross-pl'
  | 'cron'
  | 'database'
  | 'external';

/** @public */
export type NetworkFlowNode = {
  id: string;
  label: string;
  namespace: string;
  nodeType: NetworkFlowNodeType;
  group: string;
};

/** @public */
export type NetworkFlowEdge = {
  from: string;
  to: string;
  edgeType: NetworkFlowEdgeType;
  used: boolean;
  /** When false, `used` must be ignored. */
  evaluated: boolean;
};

/** @public */
export type NetworkFlowGraph = {
  nodes: NetworkFlowNode[];
  edges: NetworkFlowEdge[];
};

/** @public */
export type ScalerKind = 'K8s' | 'Gcp' | 'Flow';

/** @public */
export type ScalerPeriodType = 'up' | 'down' | 'noaction';

/** Kubernetes Ready condition status, empty when unknown. @public */
export type ScalerReady = 'True' | 'False' | 'Unknown' | '';

/** @public */
export type ScalerPeriod = {
  name: string;
  type: ScalerPeriodType;
  /** IANA timezone, empty means UTC. */
  timezone: string;
  recurring: boolean;
  days: string[];
  start: string;
  end: string;
  once: boolean;
  reverse: boolean;
  gracePeriod: string;
  approximate: boolean;
};

/** @public */
export type ScalerResource = {
  kind: string;
  namespace: string;
  name: string;
  detail: string;
};

/** @public */
export type ScalerStep = {
  name: string;
  kind: string;
  periodType: ScalerPeriodType;
  periodName: string;
  ready: ScalerReady;
  successCount: number;
  failedCount: number;
  failed: ScalerResource[];
};

/** @public */
export type Scaler = {
  portal: string;
  kind: ScalerKind;
  name: string;
  uid: string;
  dryRun: boolean;
  stale: boolean;
  approximate: boolean;
  generation: number;
  observedGeneration: number;
  ready: ScalerReady;
  readyReason: string;
  readyMessage: string;
  periodType: ScalerPeriodType;
  periodName: string;
  lastTransition?: string;
  nextTransition?: string;
  /** IANA timezone of the period that owns `nextTransition`, empty means UTC. */
  nextTransitionTimezone: string;
  inWindow: boolean;
  resourceTypes: string[];
  namespaces: string[];
  excludeNamespaces: string[];
  projectId: string;
  region: string;
  periods: ScalerPeriod[];
  success: ScalerResource[];
  failed: ScalerResource[];
  steps: ScalerStep[];
  successCount: number;
  failedCount: number;
  scheduleError: string;
  failing: boolean;
};

/** @public */
export type ScalerList = {
  scalers: Scaler[];
  /** Why the list may be incomplete or stale, empty when the last sync succeeded. */
  syncError: string;
  lastSynced?: string;
};

/**
 * Result of the plugin health route: plugin status plus the outcome of the
 * SRE Portal `GET /api/health` call.
 *
 * @public
 */
export type HealthStatus = {
  /** `ok` when SRE Portal answered healthy, `degraded` when it answered unhealthy, `unavailable` when unreachable. */
  status: 'ok' | 'degraded' | 'unavailable';
  /** Error message when SRE Portal could not be reached or reported unhealthy. */
  error?: string;
};
