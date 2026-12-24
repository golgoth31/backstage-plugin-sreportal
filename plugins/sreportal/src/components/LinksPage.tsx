import { useCallback, useState } from 'react';
import { Progress, useApi } from '@backstage/frontend-plugin-api';
import { Flex, Link, SearchField, Text, TextField } from '@backstage/ui';
import type { Fqdn } from '@sreportal/plugin-sreportal-common';
import { sreportalApiRef } from '../api';
import { useDebounced } from '../hooks/useDebounced';
import { useLoad } from '../hooks/useLoad';
import { usePortalContext } from '../hooks/usePortalContext';
import { orDash, plural, safeLink } from '../utils/format';
import { groupByName, UNGROUPED } from '../utils/groupByName';
import { Cell, DataTable, GroupRow } from './DataTable';
import { ErrorNotice } from './ErrorNotice';
import { PageHeader } from './PageHeader';
import { FilterBar } from './FilterBar';

/** Delay between the last keystroke in a filter and the request. */
const FILTER_DEBOUNCE_MS = 300;

const COLUMNS = ['Status', 'FQDN', 'Record type', 'Target', 'Source'];

type Filters = { search: string; source: string; namespace: string };

const NO_FILTERS: Filters = { search: '', source: '', namespace: '' };

function FqdnName(props: { fqdn: Fqdn }) {
  const { fqdn } = props;
  const href = safeLink(fqdn.bookmark?.url);
  return (
    <>
      {href ? (
        <Link href={href} target="_blank" rel="noopener noreferrer">
          {fqdn.name}
        </Link>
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

  const groups = groupByName(
    fqdns ?? [],
    fqdn => (fqdn.groups?.length ? fqdn.groups : [UNGROUPED]),
    UNGROUPED,
  );

  const count = fqdns && plural(fqdns.length, 'FQDN');

  return (
    <Flex direction="column" gap="4">
      <PageHeader
        title="DNS Links"
        count={count}
        refreshedAt={refreshedAt}
        onRefresh={refresh}
      />
      <FilterBar>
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
      </FilterBar>
      {error && <ErrorNotice error={error} />}
      {fqdns === undefined && !error && <Progress />}
      {fqdns?.length === 0 && <Text>No DNS records</Text>}
      {groups.length > 0 && (
        <DataTable label="DNS records" columns={COLUMNS}>
          {groups.map(([group, items]) => (
            <tbody key={group}>
              <GroupRow title={group} as="h3" colSpan={COLUMNS.length} />
              {items.map(fqdn => {
                const namespace = fqdn.originRef?.namespace;
                return (
                  <tr key={`${fqdn.name}/${fqdn.recordType}`}>
                    <Cell>{fqdn.syncStatus}</Cell>
                    <Cell>
                      <FqdnName fqdn={fqdn} />
                    </Cell>
                    <Cell>{fqdn.recordType}</Cell>
                    <Cell mono>{fqdn.targets.join(', ')}</Cell>
                    <Cell>
                      {orDash(fqdn.source)}
                      {namespace && (
                        <Text as="div" color="secondary">
                          {namespace}
                        </Text>
                      )}
                    </Cell>
                  </tr>
                );
              })}
            </tbody>
          ))}
        </DataTable>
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
