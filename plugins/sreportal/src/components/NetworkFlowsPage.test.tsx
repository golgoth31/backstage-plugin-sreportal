import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Outlet, Route, Routes } from 'react-router-dom';
import type {
  NetworkFlowEdge,
  NetworkFlowGraph,
  NetworkFlowNode,
} from '@sreportal/plugin-sreportal-common';
import {
  createApiMock,
  makePortal,
  renderWithApi,
  type SreportalApiMock,
} from '../testUtils';
import { NetworkFlowsPage } from './NetworkFlowsPage';

function makeEdge(overrides: Partial<NetworkFlowEdge> = {}): NetworkFlowEdge {
  return {
    from: 'a',
    to: 'b',
    edgeType: 'internal',
    used: true,
    evaluated: true,
    ...overrides,
  };
}

function makeNode(overrides: Partial<NetworkFlowNode> = {}): NetworkFlowNode {
  return {
    id: 'a',
    label: 'a',
    namespace: '',
    nodeType: 'service',
    group: '',
    ...overrides,
  };
}

function graph(overrides: Partial<NetworkFlowGraph> = {}): NetworkFlowGraph {
  return { nodes: [], edges: [makeEdge()], ...overrides };
}

/** Stands in for `PortalLayout`, which shares the portal with the page. */
function LayoutStub() {
  return <Outlet context={{ portal: makePortal() }} />;
}

describe('NetworkFlowsPage', () => {
  let api: SreportalApiMock;

  beforeEach(() => {
    api = createApiMock();
  });

  function render() {
    return renderWithApi(
      <Routes>
        <Route path="/sreportal/:portalName" element={<LayoutStub />}>
          <Route index element={<NetworkFlowsPage />} />
        </Route>
      </Routes>,
      api,
      '/sreportal/main',
    );
  }

  test('lists an edge with its endpoints, type and usage', async () => {
    api.getNetworkFlows.mockResolvedValue(graph());
    render();
    expect(await screen.findByText('a')).toBeInTheDocument();
    expect(
      screen.getByRole('heading', { name: 'Network policies' }),
    ).toBeInTheDocument();
    expect(screen.getByText('0 nodes · 1 edge')).toBeInTheDocument();
    expect(screen.getByText('b')).toBeInTheDocument();
    const row = screen.getByText('a').closest('[role="row"]') as HTMLElement;
    expect(within(row).getByText('internal')).toBeInTheDocument();
    expect(within(row).getByText('Used')).toBeInTheDocument();
    expect(document.querySelector('.sreportal-table')).toBeInTheDocument();
    expect(api.getNetworkFlows).toHaveBeenCalledWith('main', {
      search: undefined,
    });
  });

  test('shows the column headers', async () => {
    api.getNetworkFlows.mockResolvedValue(graph());
    render();
    await screen.findByText('a');
    for (const name of ['From', 'To', 'Type', 'Used']) {
      expect(screen.getByRole('columnheader', { name })).toBeInTheDocument();
    }
  });

  test('shows the node label and namespace for an endpoint', async () => {
    api.getNetworkFlows.mockResolvedValue(
      graph({
        nodes: [
          makeNode({ id: 'a', label: 'checkout', namespace: 'shop' }),
          makeNode({ id: 'b', label: 'payments', namespace: 'billing' }),
        ],
      }),
    );
    render();
    expect(await screen.findByText('checkout')).toBeInTheDocument();
    expect(screen.getByText('shop')).toBeInTheDocument();
    expect(screen.getByText('payments')).toBeInTheDocument();
    expect(screen.getByText('billing')).toBeInTheDocument();
  });

  test('shows an unused edge as Unused', async () => {
    api.getNetworkFlows.mockResolvedValue(
      graph({ edges: [makeEdge({ used: false })] }),
    );
    render();
    expect(await screen.findByText('Unused')).toBeInTheDocument();
  });

  test('does not read used when the edge is not evaluated', async () => {
    api.getNetworkFlows.mockResolvedValue(
      graph({ edges: [makeEdge({ used: true, evaluated: false })] }),
    );
    render();
    const row = (await screen.findByText('Not evaluated')).closest(
      '[role="row"]',
    ) as HTMLElement;
    expect(within(row).queryByText('Used')).not.toBeInTheDocument();
    expect(within(row).queryByText('Unused')).not.toBeInTheDocument();
  });

  test('keeps edges that differ only by type', async () => {
    const errors = jest.spyOn(console, 'error').mockImplementation(() => {});
    api.getNetworkFlows.mockResolvedValue(
      graph({
        edges: [
          makeEdge({ edgeType: 'internal' }),
          makeEdge({ edgeType: 'cross-pl' }),
        ],
      }),
    );
    render();
    expect(await screen.findByText('cross-pl')).toBeInTheDocument();
    expect(screen.getByText('internal')).toBeInTheDocument();
    expect(
      errors.mock.calls.filter(call => String(call[0]).includes('same key')),
    ).toEqual([]);
    errors.mockRestore();
  });

  test('summarizes the number of nodes and edges', async () => {
    api.getNetworkFlows.mockResolvedValue(
      graph({ nodes: [makeNode(), makeNode({ id: 'b' })] }),
    );
    render();
    expect(await screen.findByText('2 nodes · 1 edge')).toBeInTheDocument();
  });

  test('shows No network flows for an empty graph', async () => {
    api.getNetworkFlows.mockResolvedValue({ nodes: [], edges: [] });
    render();
    expect(await screen.findByText('No network flows')).toBeInTheDocument();
  });

  test('shows no empty state until the first load ends', async () => {
    api.getNetworkFlows.mockReturnValue(new Promise(() => {}));
    render();
    expect(screen.getByTestId('core-progress')).toBeInTheDocument();
    expect(screen.queryByText('No network flows')).not.toBeInTheDocument();
  });

  test('passes the search to getNetworkFlows', async () => {
    api.getNetworkFlows.mockResolvedValue({ nodes: [], edges: [] });
    render();
    await screen.findByText('No network flows');

    await userEvent
      .setup()
      .type(screen.getByRole('searchbox', { name: 'Search' }), 'pay');

    await waitFor(() =>
      expect(api.getNetworkFlows).toHaveBeenLastCalledWith('main', {
        search: 'pay',
      }),
    );
  });

  test('Refresh reloads the flows and shows the refresh time', async () => {
    api.getNetworkFlows.mockResolvedValue({ nodes: [], edges: [] });
    render();
    expect(await screen.findByText(/Last refreshed/)).toBeInTheDocument();
    expect(api.getNetworkFlows).toHaveBeenCalledTimes(1);

    api.getNetworkFlows.mockResolvedValue(
      graph({ edges: [makeEdge({ from: 'web', to: 'db' })] }),
    );
    await userEvent
      .setup()
      .click(screen.getByRole('button', { name: 'Refresh' }));

    expect(await screen.findByText('web')).toBeInTheDocument();
    expect(api.getNetworkFlows).toHaveBeenCalledTimes(2);
  });

  test('shows the API error message', async () => {
    api.getNetworkFlows.mockRejectedValue(new Error('portal "main" not found'));
    render();
    expect(
      await screen.findByText('portal "main" not found'),
    ).toBeInTheDocument();
  });

  test('backend 502 shows SRE Portal is unavailable', async () => {
    api.getNetworkFlows.mockRejectedValue(
      new Error('SRE Portal is unavailable'),
    );
    render();
    expect(
      await screen.findByText('SRE Portal is unavailable'),
    ).toBeInTheDocument();
  });

  test('a failed refresh keeps the last edges and reports the error', async () => {
    api.getNetworkFlows.mockResolvedValueOnce(graph());
    render();
    expect(await screen.findByText('a')).toBeInTheDocument();

    api.getNetworkFlows.mockRejectedValue(
      new Error('SRE Portal is unavailable'),
    );
    await userEvent
      .setup()
      .click(screen.getByRole('button', { name: 'Refresh' }));

    expect(
      await screen.findByText('SRE Portal is unavailable'),
    ).toBeInTheDocument();
    expect(screen.getByText('a')).toBeInTheDocument();
  });
});
