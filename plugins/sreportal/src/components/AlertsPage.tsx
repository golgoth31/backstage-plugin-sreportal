import { useCallback, useState } from 'react';
import { Progress, useApi } from '@backstage/frontend-plugin-api';
import { Badge, Flex, SearchField, Select, Text } from '@backstage/ui';
import type {
  Alert,
  AlertmanagerResource,
} from '@sreportal/plugin-sreportal-common';
import { sreportalApiRef } from '../api';
import { useDebounced } from '../hooks/useDebounced';
import { useLoad } from '../hooks/useLoad';
import { usePortalContext } from '../hooks/usePortalContext';
import { orDash, plural } from '../utils/format';
import { DataTable } from './DataTable';
import { ErrorNotice } from './ErrorNotice';
import { PageHeader } from './PageHeader';
import { RefreshBar } from './RefreshBar';

/** Delay between the last keystroke in the search and the request. */
const FILTER_DEBOUNCE_MS = 300;

const ALL_STATES = 'all';

/** Alertmanager alert states, as reported by SRE Portal. */
const STATE_OPTIONS = [
  { id: ALL_STATES, label: 'All states' },
  { id: 'active', label: 'active' },
  { id: 'suppressed', label: 'suppressed' },
  { id: 'unprocessed', label: 'unprocessed' },
];

type Filters = { search: string; state: string };

const NO_FILTERS: Filters = { search: '', state: ALL_STATES };

/**
 * Header count over all resources. It says how many alerts are active when some
 * are not, and how many resources are not ready, since their alerts may be
 * missing. Without any resource there is nothing to count.
 */
function countLabel(resources: AlertmanagerResource[]): string | undefined {
  if (resources.length === 0) {
    return undefined;
  }
  const alerts = resources.flatMap(resource => resource.alerts);
  const active = alerts.filter(alert => alert.state === 'active').length;
  const notReady = resources.filter(resource => !resource.ready).length;
  return [
    plural(alerts.length, 'alert'),
    active < alerts.length ? `${active} active` : undefined,
    notReady > 0
      ? `${notReady} of ${plural(resources.length, 'Alertmanager')} not ready`
      : undefined,
  ]
    .filter(Boolean)
    .join(' · ');
}

function AlertRow(props: { alert: Alert }) {
  const { alert } = props;
  const { alertname, ...otherLabels } = alert.labels;
  const labels = Object.entries(otherLabels)
    .map(([key, value]) => `${key}=${value}`)
    .join(' · ');
  const summary = alert.annotations.summary;
  return (
    <tr>
      <td>{alertname || alert.fingerprint}</td>
      <td>{orDash(alert.state)}</td>
      <td className="sreportal-wrap">{orDash(labels)}</td>
      <td className="sreportal-wrap">{orDash(summary)}</td>
    </tr>
  );
}

function AlertmanagerSection(props: { resource: AlertmanagerResource }) {
  const { resource } = props;
  return (
    <Flex direction="column" gap="2">
      <Flex align="center" gap="2">
        <Text as="h3" variant="title-small">
          {resource.name}
        </Text>
        {!resource.ready && <Badge>Not ready</Badge>}
      </Flex>
      {resource.alerts.length === 0 && <Text>No alerts</Text>}
      {resource.alerts.length > 0 && (
        <DataTable
          label={`Alerts for ${resource.name}`}
          columns={['Alert', 'State', 'Labels', 'Summary']}
        >
          <tbody>
            {resource.alerts.map(alert => (
              <AlertRow key={alert.fingerprint} alert={alert} />
            ))}
          </tbody>
        </DataTable>
      )}
    </Flex>
  );
}

function AlertsContent(props: { portal: string }) {
  const { portal } = props;
  const api = useApi(sreportalApiRef);
  const [filters, setFilters] = useState<Filters>(NO_FILTERS);
  const applied = useDebounced(filters, FILTER_DEBOUNCE_MS);

  const fetchAlerts = useCallback(
    () =>
      api.listAlerts(portal, {
        search: applied.search || undefined,
        state: applied.state === ALL_STATES ? undefined : applied.state,
      }),
    [api, portal, applied],
  );
  const { data: resources, error, refreshedAt, refresh } = useLoad(fetchAlerts);
  const count = resources && countLabel(resources);

  return (
    <Flex direction="column" gap="4">
      <PageHeader
        title="Active alerts"
        count={count}
        refreshedAt={refreshedAt}
        onRefresh={refresh}
      />
      <RefreshBar>
        <SearchField
          label="Search"
          value={filters.search}
          onChange={search => setFilters(f => ({ ...f, search }))}
        />
        <Select
          label="State"
          options={STATE_OPTIONS}
          value={filters.state}
          onChange={key => setFilters(f => ({ ...f, state: String(key) }))}
        />
      </RefreshBar>
      {error && <ErrorNotice error={error} />}
      {resources === undefined && !error && <Progress />}
      {resources?.length === 0 && <Text>No Alertmanager resources</Text>}
      {resources?.map(resource => (
        <AlertmanagerSection
          key={`${resource.namespace}/${resource.name}`}
          resource={resource}
        />
      ))}
    </Flex>
  );
}

/**
 * Alerts section of a portal: its Alertmanager resources and their alerts,
 * with search and state filters. Refreshed every 30 seconds.
 */
export function AlertsPage() {
  const { portal } = usePortalContext();
  // Remount on a portal switch so the previous portal's alerts never show.
  return <AlertsContent key={portal.name} portal={portal.name} />;
}
