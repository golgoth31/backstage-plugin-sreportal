import { useCallback, useEffect, useRef, useState } from 'react';
import { Progress, useApi } from '@backstage/frontend-plugin-api';
import {
  Button,
  Card,
  CardBody,
  Flex,
  Grid,
  SearchField,
  Text,
  TextField,
} from '@backstage/ui';
import type { Fqdn } from '@sreportal/plugin-sreportal-common';
import { sreportalApiRef } from '../api';
import { usePoll } from '../hooks/usePoll';
import { usePortalContext } from '../hooks/usePortalContext';
import { ErrorNotice } from './ErrorNotice';

/** Delay between the last keystroke in a filter and the request. */
const FILTER_DEBOUNCE_MS = 300;

const UNGROUPED = 'Ungrouped';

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

/** Bookmark URLs come from cluster annotations: only link http(s) ones. */
function safeBookmarkUrl(fqdn: Fqdn): string | undefined {
  const url = fqdn.bookmark?.url;
  if (!url) {
    return undefined;
  }
  try {
    const { protocol } = new URL(url);
    return protocol === 'http:' || protocol === 'https:' ? url : undefined;
  } catch {
    return undefined;
  }
}

function FqdnCard(props: { fqdn: Fqdn }) {
  const { fqdn } = props;
  const href = safeBookmarkUrl(fqdn);
  const namespace = fqdn.originRef?.namespace;
  const details = [fqdn.recordType, fqdn.source, namespace]
    .filter(Boolean)
    .join(' · ');
  const body = (
    <CardBody>
      <Flex direction="column" gap="1">
        <Text weight="bold">{fqdn.name}</Text>
        {details && <Text color="secondary">{details}</Text>}
        {fqdn.description && <Text color="secondary">{fqdn.description}</Text>}
      </Flex>
    </CardBody>
  );
  return href ? (
    <Card
      href={href}
      label={`Open ${fqdn.name}`}
      target="_blank"
      rel="noopener noreferrer"
    >
      {body}
    </Card>
  ) : (
    <Card>{body}</Card>
  );
}

function useDebounced<T>(value: T, delayMs: number): T {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const id = setTimeout(() => setDebounced(value), delayMs);
    return () => clearTimeout(id);
  }, [value, delayMs]);
  return debounced;
}

function LinksContent(props: { portal: string }) {
  const { portal } = props;
  const api = useApi(sreportalApiRef);
  const [filters, setFilters] = useState<Filters>(NO_FILTERS);
  const [fqdns, setFqdns] = useState<Fqdn[] | undefined>();
  const [error, setError] = useState<Error | undefined>();
  const [refreshedAt, setRefreshedAt] = useState<Date | undefined>();
  const mounted = useRef(true);
  const latestRequest = useRef(0);

  const applied = useDebounced(filters, FILTER_DEBOUNCE_MS);

  const load = useCallback(async () => {
    const request = ++latestRequest.current;
    try {
      const result = await api.listFqdns(portal, {
        search: applied.search || undefined,
        source: applied.source || undefined,
        namespace: applied.namespace || undefined,
      });
      if (mounted.current && request === latestRequest.current) {
        setFqdns(result.fqdns);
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

  const groups = groupFqdns(fqdns ?? []);

  return (
    <Flex direction="column" gap="4">
      <Flex align="end" gap="3">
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
      {fqdns === undefined && !error && <Progress />}
      {fqdns?.length === 0 && <Text>No DNS records</Text>}
      {groups.map(([group, items]) => (
        <Flex key={group} direction="column" gap="2">
          <Text as="h3" variant="title-small">
            {group}
          </Text>
          <Grid.Root columns={{ initial: '1', md: '3' }} gap="3">
            {items.map(fqdn => (
              <Grid.Item key={`${fqdn.name}/${fqdn.recordType}`}>
                <FqdnCard fqdn={fqdn} />
              </Grid.Item>
            ))}
          </Grid.Root>
        </Flex>
      ))}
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
