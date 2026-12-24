import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Progress, useApi } from '@backstage/frontend-plugin-api';
import {
  Button,
  CellText,
  Flex,
  SearchField,
  Table,
  Text,
  type ColumnConfig,
} from '@backstage/ui';
import type {
  NetworkFlowEdge,
  NetworkFlowGraph,
  NetworkFlowNode,
} from '@sreportal/plugin-sreportal-common';
import { sreportalApiRef } from '../api';
import { useDebounced } from '../hooks/useDebounced';
import { usePoll } from '../hooks/usePoll';
import { usePortalContext } from '../hooks/usePortalContext';
import { ErrorNotice } from './ErrorNotice';

/** Delay between the last keystroke in the search and the request. */
const FILTER_DEBOUNCE_MS = 300;

/** An edge as a table row. An edge is identified by its ends and its type. */
type EdgeRow = NetworkFlowEdge & { id: string };

function toRow(edge: NetworkFlowEdge): EdgeRow {
  return { ...edge, id: [edge.from, edge.to, edge.edgeType].join('|') };
}

/** `used` only means something once SRE Portal has evaluated the edge. */
function usageLabel(edge: NetworkFlowEdge): string {
  if (!edge.evaluated) {
    return 'Not evaluated';
  }
  return edge.used ? 'Used' : 'Unused';
}

function plural(count: number, noun: string): string {
  return `${count} ${noun}${count === 1 ? '' : 's'}`;
}

/** The columns of the edge table. Ends show the node label when known. */
function edgeColumns(
  nodes: Map<string, NetworkFlowNode>,
): ColumnConfig<EdgeRow>[] {
  const end = (id: string) => {
    const node = nodes.get(id);
    return <CellText title={node?.label || id} description={node?.namespace} />;
  };
  return [
    {
      id: 'from',
      label: 'From',
      isRowHeader: true,
      cell: edge => end(edge.from),
    },
    { id: 'to', label: 'To', cell: edge => end(edge.to) },
    {
      id: 'edgeType',
      label: 'Type',
      cell: edge => <CellText title={edge.edgeType} />,
    },
    {
      id: 'used',
      label: 'Used',
      cell: edge => <CellText title={usageLabel(edge)} />,
    },
  ];
}

function NetworkFlowsContent(props: { portal: string }) {
  const { portal } = props;
  const api = useApi(sreportalApiRef);
  const [search, setSearch] = useState('');
  const [graph, setGraph] = useState<NetworkFlowGraph | undefined>();
  const [error, setError] = useState<Error | undefined>();
  const [refreshedAt, setRefreshedAt] = useState<Date | undefined>();
  const mounted = useRef(true);
  const latestRequest = useRef(0);

  const appliedSearch = useDebounced(search, FILTER_DEBOUNCE_MS);

  const load = useCallback(async () => {
    const request = ++latestRequest.current;
    try {
      const result = await api.getNetworkFlows(portal, {
        search: appliedSearch || undefined,
      });
      if (mounted.current && request === latestRequest.current) {
        setGraph(result);
        setError(undefined);
        setRefreshedAt(new Date());
      }
    } catch (e) {
      if (mounted.current && request === latestRequest.current) {
        setError(e instanceof Error ? e : new Error(String(e)));
      }
    }
  }, [api, portal, appliedSearch]);

  useEffect(() => {
    mounted.current = true;
    load();
    return () => {
      mounted.current = false;
    };
  }, [load]);

  usePoll(load);

  const columns = useMemo(
    () => edgeColumns(new Map((graph?.nodes ?? []).map(n => [n.id, n]))),
    [graph],
  );
  const rows = useMemo(() => (graph?.edges ?? []).map(toRow), [graph]);

  return (
    <Flex direction="column" gap="4">
      <Flex align="end" gap="3">
        <SearchField label="Search" value={search} onChange={setSearch} />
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
      {graph === undefined && !error && <Progress />}
      {graph && rows.length === 0 && <Text>No network flows</Text>}
      {graph && rows.length > 0 && (
        <>
          <Text color="secondary">
            {`${plural(graph.nodes.length, 'node')} · ${plural(
              rows.length,
              'edge',
            )}`}
          </Text>
          <Table
            columnConfig={columns}
            data={rows}
            pagination={{ type: 'none' }}
          />
        </>
      )}
    </Flex>
  );
}

/**
 * Network flows section of a portal: the edges of the service topology as a
 * table. Refreshed every 30 seconds.
 */
export function NetworkFlowsPage() {
  const { portal } = usePortalContext();
  // Remount on a portal switch so the previous portal's flows never show.
  return <NetworkFlowsContent key={portal.name} portal={portal.name} />;
}
