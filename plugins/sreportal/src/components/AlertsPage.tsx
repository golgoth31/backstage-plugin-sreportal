import { useCallback, useEffect, useRef, useState } from 'react';
import { Progress, useApi } from '@backstage/frontend-plugin-api';
import {
  Badge,
  Button,
  Card,
  CardBody,
  Flex,
  SearchField,
  Select,
  Text,
} from '@backstage/ui';
import type {
  Alert,
  AlertmanagerResource,
} from '@sreportal/plugin-sreportal-common';
import { sreportalApiRef } from '../api';
import { useDebounced } from '../hooks/useDebounced';
import { usePoll } from '../hooks/usePoll';
import { usePortalContext } from '../hooks/usePortalContext';
import { ErrorNotice } from './ErrorNotice';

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

function AlertItem(props: { alert: Alert }) {
  const { alert } = props;
  const { alertname, ...otherLabels } = alert.labels;
  const labels = Object.entries(otherLabels)
    .map(([key, value]) => `${key}=${value}`)
    .join(' · ');
  const summary = alert.annotations.summary;
  return (
    <Card>
      <CardBody>
        <Flex direction="column" gap="1">
          <Flex align="center" gap="2">
            <Text weight="bold">{alertname || alert.fingerprint}</Text>
            <Badge>{alert.state}</Badge>
          </Flex>
          {labels && <Text color="secondary">{labels}</Text>}
          {summary && <Text color="secondary">{summary}</Text>}
        </Flex>
      </CardBody>
    </Card>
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
      {resource.alerts.map(alert => (
        <AlertItem key={alert.fingerprint} alert={alert} />
      ))}
    </Flex>
  );
}

function AlertsContent(props: { portal: string }) {
  const { portal } = props;
  const api = useApi(sreportalApiRef);
  const [filters, setFilters] = useState<Filters>(NO_FILTERS);
  const [resources, setResources] = useState<
    AlertmanagerResource[] | undefined
  >();
  const [error, setError] = useState<Error | undefined>();
  const [refreshedAt, setRefreshedAt] = useState<Date | undefined>();
  const mounted = useRef(true);
  const latestRequest = useRef(0);

  const applied = useDebounced(filters, FILTER_DEBOUNCE_MS);

  const load = useCallback(async () => {
    const request = ++latestRequest.current;
    try {
      const result = await api.listAlerts(portal, {
        search: applied.search || undefined,
        state: applied.state === ALL_STATES ? undefined : applied.state,
      });
      if (mounted.current && request === latestRequest.current) {
        setResources(result);
        setError(undefined);
        setRefreshedAt(new Date());
      }
    } catch (e) {
      if (mounted.current && request === latestRequest.current) {
        setError(e instanceof Error ? e : new Error(String(e)));
      }
    }
  }, [api, portal, applied]);

  useEffect(() => {
    mounted.current = true;
    load();
    return () => {
      mounted.current = false;
    };
  }, [load]);

  usePoll(load);

  return (
    <Flex direction="column" gap="4">
      <Flex align="end" gap="3">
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
        <Button variant="secondary" onPress={() => load()}>
          Refresh
        </Button>
        {refreshedAt && (
          <Text color="secondary">
            Last refreshed {refreshedAt.toLocaleTimeString()}
          </Text>
        )}
      </Flex>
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
