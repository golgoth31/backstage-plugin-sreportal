import { useCallback, useState } from 'react';
import { Progress, useApi } from '@backstage/frontend-plugin-api';
import { Flex, SearchField, Text, TextField } from '@backstage/ui';
import type { Fqdn } from '@sreportal/plugin-sreportal-common';
import { sreportalApiRef } from '../api';
import { useDebounced } from '../hooks/useDebounced';
import { useLoad } from '../hooks/useLoad';
import { usePortalContext } from '../hooks/usePortalContext';
import { safeLink } from '../utils/format';
import { ErrorNotice } from './ErrorNotice';
import { PageHeader } from './PageHeader';
import { RefreshBar } from './RefreshBar';

/** Delay between the last keystroke in a filter and the request. */
const FILTER_DEBOUNCE_MS = 300;

const UNGROUPED = 'Ungrouped';

/** One target as itself, several as a comma-separated list. */
function formatTargets(targets: string[]): string | undefined {
  if (targets.length === 0) {
    return undefined;
  }
  if (targets.length === 1) {
    return targets[0];
  }
  return targets.join(', ');
}

type Filters = { search: string; source: string; namespace: string };

const NO_FILTERS: Filters = { search: '', source: '', namespace: '' };

/** Group name to its FQDNs, groups sorted by name with `Ungrouped` last. */
export function groupFqdns(fqdns: Fqdn[]): [string, Fqdn[]][] {
  const groups = new Map<string, Fqdn[]>();
  for (const fqdn of fqdns) {
    const names = fqdn.groups?.length ? fqdn.groups : [UNGROUPED];
    for (const name of names) {
      groups.set(name, [...(groups.get(name) ?? []), fqdn]);
    }
  }
  return [...groups.entries()].sort(([a], [b]) => {
    if (a === b) {
      return 0;
    }
    if (a === UNGROUPED) {
      return 1;
    }
    if (b === UNGROUPED) {
      return -1;
    }
    return a.localeCompare(b);
  });
}

function FqdnName(props: { fqdn: Fqdn }) {
  const { fqdn } = props;
  const href = safeLink(fqdn.bookmark?.url);
  return (
    <>
      {href ? (
        <a href={href} target="_blank" rel="noopener noreferrer">
          {fqdn.name}
        </a>
      ) : (
        fqdn.name
      )}
      {fqdn.description ? (
        <Text as="div" color="secondary">
          {fqdn.description}
        </Text>
      ) : null}
    </>
  );
}

function LinksContent(props: { portal: string }) {
  const { portal } = props;
  const api = useApi(sreportalApiRef);
  const [filters, setFilters] = useState<Filters>(NO_FILTERS);
  const applied = useDebounced(filters, FILTER_DEBOUNCE_MS);

  const fetchFqdns = useCallback(
    async () =>
      (
        await api.listFqdns(portal, {
          search: applied.search || undefined,
          source: applied.source || undefined,
          namespace: applied.namespace || undefined,
        })
      ).fqdns,
    [api, portal, applied],
  );
  const { data: fqdns, error, refreshedAt, refresh } = useLoad(fetchFqdns);

  const groups = groupFqdns(fqdns ?? []);

  const count =
    fqdns === undefined
      ? undefined
      : `${fqdns.length} ${fqdns.length === 1 ? 'FQDN' : 'FQDNs'}`;

  return (
    <Flex direction="column" gap="4">
      <PageHeader
        title="DNS Links"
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
        <TextField
          label="Source"
          value={filters.source}
          onChange={source => setFilters(f => ({ ...f, source }))}
        />
        <TextField
          label="Namespace"
          value={filters.namespace}
          onChange={namespace => setFilters(f => ({ ...f, namespace }))}
        />
      </RefreshBar>
      {error && <ErrorNotice error={error} />}
      {fqdns === undefined && !error && <Progress />}
      {fqdns?.length === 0 && <Text>No DNS records</Text>}
      {groups.length > 0 && (
        <table className="sreportal-table" aria-label="DNS records">
          <thead>
            <tr>
              <th>Status</th>
              <th>FQDN</th>
              <th>Record type</th>
              <th>Target</th>
              <th>Source</th>
            </tr>
          </thead>
          {groups.map(([group, items]) => (
            <tbody key={group}>
              <tr>
                <td colSpan={5}>
                  <Text as="h3" variant="title-small">
                    {group}
                  </Text>
                </td>
              </tr>
              {items.map(fqdn => {
                const targets = formatTargets(fqdn.targets);
                return (
                  <tr key={`${fqdn.name}/${fqdn.recordType}`}>
                    <td>{fqdn.syncStatus || '—'}</td>
                    <td className="sreportal-wrap">
                      <FqdnName fqdn={fqdn} />
                    </td>
                    <td>{fqdn.recordType}</td>
                    <td className="sreportal-wrap">
                      {targets ? (
                        <span className="sreportal-mono">{targets}</span>
                      ) : (
                        '—'
                      )}
                    </td>
                    <td>{fqdn.source}</td>
                  </tr>
                );
              })}
            </tbody>
          ))}
        </table>
      )}
    </Flex>
  );
}

/**
 * DNS section of a portal: FQDNs grouped by group, bookmarks as links, with
 * search, source and namespace filters. Refreshed every 30 seconds.
 */
export function LinksPage() {
  const { portal } = usePortalContext();
  // Remount on a portal switch so the previous portal's list never shows.
  return <LinksContent key={portal.name} portal={portal.name} />;
}
