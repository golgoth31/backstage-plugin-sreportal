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
      <td>{alert.state}</td>
      <td className="sreportal-wrap">{labels}</td>
      <td className="sreportal-wrap">{summary}</td>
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
        <table
          className="sreportal-table"
          aria-label={`Alerts for ${resource.name}`}
        >
          <thead>
            <tr>
              <th>Alert</th>
              <th>State</th>
              <th>Labels</th>
              <th>Summary</th>
            </tr>
          </thead>
          <tbody>
            {resource.alerts.map(alert => (
              <AlertRow key={alert.fingerprint} alert={alert} />
            ))}
          </tbody>
        </table>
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
  const alertCount = resources?.reduce(
    (sum, resource) => sum + resource.alerts.length,
    0,
  );
  const count =
    alertCount === undefined
      ? undefined
      : `${alertCount} ${alertCount === 1 ? 'alert' : 'alerts'}`;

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
