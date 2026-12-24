import { useCallback, useEffect, useRef, useState } from 'react';
import { Progress, useApi } from '@backstage/frontend-plugin-api';
import {
  Alert,
  Badge,
  Button,
  Card,
  CardBody,
  Checkbox,
  Flex,
  SearchField,
  Select,
  Text,
} from '@backstage/ui';
import type { Scaler, ScalerList } from '@sreportal/plugin-sreportal-common';
import { sreportalApiRef } from '../api';
import { useDebounced } from '../hooks/useDebounced';
import { usePoll } from '../hooks/usePoll';
import { usePortalContext } from '../hooks/usePortalContext';
import { ErrorNotice } from './ErrorNotice';

/** Delay between the last keystroke in the search and the request. */
const FILTER_DEBOUNCE_MS = 300;

const ALL_KINDS = 'all';

/** Scaler kinds SRE Portal reports. */
const KIND_OPTIONS = [
  { id: ALL_KINDS, label: 'All kinds' },
  { id: 'K8s', label: 'K8s' },
  { id: 'Gcp', label: 'Gcp' },
  { id: 'Flow', label: 'Flow' },
];

type Filters = { search: string; kind: string; failingOnly: boolean };

const NO_FILTERS: Filters = {
  search: '',
  kind: ALL_KINDS,
  failingOnly: false,
};

function formatTime(
  timestamp: string | undefined,
  timeZone?: string,
): string | undefined {
  if (!timestamp) {
    return undefined;
  }
  const date = new Date(timestamp);
  if (Number.isNaN(date.getTime())) {
    return timestamp;
  }
  try {
    return date.toLocaleString(undefined, { timeZone });
  } catch {
    // An unknown timezone name: show the time in the local timezone.
    return date.toLocaleString();
  }
}

function readyLabel(ready: Scaler['ready']): string {
  switch (ready) {
    case 'True':
      return 'Ready';
    case 'False':
      return 'Not ready';
    default:
      return 'Ready unknown';
  }
}

/** A scaler is identified by its kind and name, or by its uid when it has one. */
function scalerKey(scaler: Scaler): string {
  return scaler.uid || `${scaler.kind}/${scaler.name}`;
}

function nextChangeLabel(scaler: Scaler): string {
  const timezone = scaler.nextTransitionTimezone || 'UTC';
  const next = formatTime(scaler.nextTransition, timezone);
  return next ? `Next change ${next} (${timezone})` : 'No scheduled change';
}

function ScalerItem(props: { scaler: Scaler }) {
  const { scaler } = props;
  return (
    <Card>
      <CardBody>
        <Flex direction="column" gap="1">
          <Flex align="center" gap="2">
            <Text weight="bold">{scaler.name}</Text>
            <Badge>{scaler.kind}</Badge>
            {scaler.periodType && <Badge>{scaler.periodType}</Badge>}
            <Badge>{readyLabel(scaler.ready)}</Badge>
            {scaler.failing && <Badge>Failing</Badge>}
            {scaler.dryRun && <Badge>Dry run</Badge>}
            {scaler.stale && <Badge>Stale</Badge>}
          </Flex>
          <Text color="secondary">{nextChangeLabel(scaler)}</Text>
          {scaler.failedCount > 0 && (
            <Text color="secondary">{`${scaler.failedCount} failed`}</Text>
          )}
          {scaler.scheduleError && (
            <Alert
              status="danger"
              title="Schedule error"
              description={scaler.scheduleError}
            />
          )}
        </Flex>
      </CardBody>
    </Card>
  );
}

function ScalersContent(props: { portal: string }) {
  const { portal } = props;
  const api = useApi(sreportalApiRef);
  const [filters, setFilters] = useState<Filters>(NO_FILTERS);
  const [list, setList] = useState<ScalerList | undefined>();
  const [error, setError] = useState<Error | undefined>();
  const [refreshedAt, setRefreshedAt] = useState<Date | undefined>();
  const mounted = useRef(true);
  const latestRequest = useRef(0);

  const applied = useDebounced(filters, FILTER_DEBOUNCE_MS);

  const load = useCallback(async () => {
    const request = ++latestRequest.current;
    try {
      const result = await api.listScalers(portal, {
        search: applied.search || undefined,
        kind: applied.kind === ALL_KINDS ? undefined : applied.kind,
        failingOnly: applied.failingOnly || undefined,
      });
      if (mounted.current && request === latestRequest.current) {
        setList(result);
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
          label="Kind"
          options={KIND_OPTIONS}
          value={filters.kind}
          onChange={key => setFilters(f => ({ ...f, kind: String(key) }))}
        />
        <Checkbox
          isSelected={filters.failingOnly}
          onChange={failingOnly => setFilters(f => ({ ...f, failingOnly }))}
        >
          Failing only
        </Checkbox>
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
      {list === undefined && !error && <Progress />}
      {list?.syncError && (
        <Alert
          status="warning"
          title="Scalers may be incomplete or stale"
          description={list.syncError}
        />
      )}
      {list?.lastSynced && (
        <Text color="secondary">Last synced {formatTime(list.lastSynced)}</Text>
      )}
      {list?.scalers.length === 0 && <Text>No scalers</Text>}
      {list?.scalers.map(scaler => (
        <ScalerItem key={scalerKey(scaler)} scaler={scaler} />
      ))}
    </Flex>
  );
}

/**
 * Scalers section of a portal: its cloud scalers with kind, state, next
 * change and readiness, with search, kind and failing filters. Refreshed
 * every 30 seconds.
 */
export function ScalersPage() {
  const { portal } = usePortalContext();
  // Remount on a portal switch so the previous portal's scalers never show.
  return <ScalersContent key={portal.name} portal={portal.name} />;
}
