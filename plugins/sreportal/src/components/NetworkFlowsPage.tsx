import { useCallback, useMemo, useState } from 'react';
import { Progress, useApi } from '@backstage/frontend-plugin-api';
import {
  CellText,
  Flex,
  SearchField,
  Table,
  Text,
  type ColumnConfig,
} from '@backstage/ui';
import type {
  NetworkFlowEdge,
  NetworkFlowNode,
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
  const appliedSearch = useDebounced(search, FILTER_DEBOUNCE_MS);

  const fetchGraph = useCallback(
    () =>
      api.getNetworkFlows(portal, {
        search: appliedSearch || undefined,
      }),
    [api, portal, appliedSearch],
  );
  const { data: graph, error, refreshedAt, refresh } = useLoad(fetchGraph);

  const columns = useMemo(
    () => edgeColumns(new Map((graph?.nodes ?? []).map(n => [n.id, n]))),
    [graph],
  );
  const rows = useMemo(() => (graph?.edges ?? []).map(toRow), [graph]);
  const count = graph
    ? `${plural(graph.nodes.length, 'node')} · ${plural(rows.length, 'edge')}`
    : undefined;

  return (
    <Flex direction="column" gap="4">
      <PageHeader
        title="Network policies"
        count={count}
        refreshedAt={refreshedAt}
        onRefresh={refresh}
      />
      <RefreshBar>
        <SearchField label="Search" value={search} onChange={setSearch} />
      </RefreshBar>
      {error && <ErrorNotice error={error} />}
      {graph === undefined && !error && <Progress />}
      {graph && rows.length === 0 && <Text>No network flows</Text>}
      {graph && rows.length > 0 && (
        <div className="sreportal-table">
          <Table
            columnConfig={columns}
            data={rows}
            pagination={{ type: 'none' }}
          />
        </div>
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
