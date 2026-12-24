import { useCallback, useState } from 'react';
import { Progress, useApi } from '@backstage/frontend-plugin-api';
import {
  Alert,
  Badge,
  Checkbox,
  Flex,
  SearchField,
  Select,
  Text,
} from '@backstage/ui';
import type { Scaler } from '@sreportal/plugin-sreportal-common';
import { sreportalApiRef } from '../api';
import { useDebounced } from '../hooks/useDebounced';
import { useLoad } from '../hooks/useLoad';
import { usePortalContext } from '../hooks/usePortalContext';
import { formatTime } from '../utils/format';
import { ErrorNotice } from './ErrorNotice';
import { PageHeader } from './PageHeader';
import { RefreshBar } from './RefreshBar';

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

function ScalerRow(props: { scaler: Scaler }) {
  const { scaler } = props;
  return (
    <tr>
      <td className="sreportal-wrap">
        <Flex align="center" gap="2">
          <Text weight="bold">{scaler.name}</Text>
          {scaler.failing && <Badge>Failing</Badge>}
          {scaler.dryRun && <Badge>Dry run</Badge>}
          {scaler.stale && <Badge>Stale</Badge>}
        </Flex>
        {scaler.failedCount > 0 && (
          <Text
            as="div"
            color="secondary"
          >{`${scaler.failedCount} failed`}</Text>
        )}
        {scaler.scheduleError && (
          <Alert
            status="danger"
            title="Schedule error"
            description={scaler.scheduleError}
          />
        )}
      </td>
      <td>{scaler.kind}</td>
      <td>{scaler.periodType}</td>
      <td>{readyLabel(scaler.ready)}</td>
      <td className="sreportal-wrap">{nextChangeLabel(scaler)}</td>
    </tr>
  );
}

function ScalersContent(props: { portal: string }) {
  const { portal } = props;
  const api = useApi(sreportalApiRef);
  const [filters, setFilters] = useState<Filters>(NO_FILTERS);
  const applied = useDebounced(filters, FILTER_DEBOUNCE_MS);

  const fetchScalers = useCallback(
    () =>
      api.listScalers(portal, {
        search: applied.search || undefined,
        kind: applied.kind === ALL_KINDS ? undefined : applied.kind,
        failingOnly: applied.failingOnly || undefined,
      }),
    [api, portal, applied],
  );
  const { data: list, error, refreshedAt, refresh } = useLoad(fetchScalers);
  const count =
    list === undefined
      ? undefined
      : `${list.scalers.length} ${
          list.scalers.length === 1 ? 'scaler' : 'scalers'
        }`;

  return (
    <Flex direction="column" gap="4">
      <PageHeader
        title="Scaler schedules"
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
      </RefreshBar>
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
      {list && list.scalers.length > 0 && (
        <table className="sreportal-table" aria-label="Scalers">
          <thead>
            <tr>
              <th>Name</th>
              <th>Kind</th>
              <th>Period</th>
              <th>Ready</th>
              <th>Next change</th>
            </tr>
          </thead>
          <tbody>
            {list.scalers.map(scaler => (
              <ScalerRow key={scalerKey(scaler)} scaler={scaler} />
            ))}
          </tbody>
        </table>
      )}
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
