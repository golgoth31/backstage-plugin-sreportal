import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Outlet, Route, Routes } from 'react-router-dom';
import type { Fqdn } from '@sreportal/plugin-sreportal-common';
import {
  createApiMock,
  makePortal,
  renderWithApi,
  rowTexts,
  type SreportalApiMock,
} from '../testUtils';
import { LinksPage } from './LinksPage';

function makeFqdn(overrides: Partial<Fqdn> = {}): Fqdn {
  return {
    name: 'grafana.example.com',
    source: 'external-dns',
    groups: ['Observability'],
    description: '',
    recordType: 'A',
    targets: ['10.0.0.1'],
    syncStatus: 'sync',
    portals: ['main'],
    ...overrides,
  };
}

const grafanaBookmark = {
  scheme: 'https',
  port: 443,
  path: '/',
  url: 'https://grafana.example.com/',
  icon: 'grafana',
};

/** Stands in for `PortalLayout`, which shares the portal with the page. */
function LayoutStub() {
  return <Outlet context={{ portal: makePortal() }} />;
}

describe('LinksPage', () => {
  let api: SreportalApiMock;

  beforeEach(() => {
    api = createApiMock();
  });

  function render() {
    return renderWithApi(
      <Routes>
        <Route path="/sreportal/:portalName" element={<LayoutStub />}>
          <Route index element={<LinksPage />} />
        </Route>
      </Routes>,
      api,
      '/sreportal/main',
    );
  }

  test('renders one DNS table with aligned columns and group rows', async () => {
    api.listFqdns.mockResolvedValue({
      fqdns: [
        makeFqdn({ bookmark: grafanaBookmark, syncStatus: 'sync' }),
        makeFqdn({ name: 'loki.example.com', groups: ['Observability'] }),
        makeFqdn({ name: 'argo.example.com', groups: ['Delivery'] }),
        makeFqdn({ name: 'misc.example.com', groups: [] }),
      ],
      totalSize: 4,
    });
    render();
    const table = await screen.findByRole('table', { name: 'DNS records' });
    expect(
      within(table)
        .getAllByRole('columnheader')
        .map(header => header.textContent),
    ).toEqual(['Status', 'FQDN', 'Record type', 'Target', 'Source']);
    expect(
      screen.getByRole('link', { name: 'grafana.example.com' }),
    ).toHaveAttribute('href', 'https://grafana.example.com/');
    expect(
      screen.getByRole('link', { name: 'grafana.example.com' }),
    ).toHaveAttribute('rel', 'noopener noreferrer');
    expect(screen.getAllByRole('heading').map(h => h.textContent)).toEqual([
      'DNS Links',
      'Delivery',
      'Observability',
      'Ungrouped',
    ]);
    const groups = within(table).getAllByRole('rowgroup').slice(1);
    expect(groups.map(group => rowTexts(group).map(cells => cells[1]))).toEqual(
      [
        ['argo.example.com'],
        ['grafana.example.com', 'loki.example.com'],
        ['misc.example.com'],
      ],
    );
    expect(screen.queryByRole('grid')).not.toBeInTheDocument();
    expect(
      screen.getByRole('heading', { name: 'DNS Links' }),
    ).toBeInTheDocument();
    expect(screen.getByText('4 FQDNs')).toBeInTheDocument();
    expect(api.listFqdns).toHaveBeenCalledWith('main', {
      search: undefined,
      source: undefined,
      namespace: undefined,
    });
  });

  test('renders one row per name and record type in a group', async () => {
    const errors = jest.spyOn(console, 'error').mockImplementation(() => {});
    api.listFqdns.mockResolvedValue({
      fqdns: [
        makeFqdn({ recordType: 'A', targets: ['10.0.0.1'] }),
        makeFqdn({ recordType: 'AAAA', targets: ['::1'] }),
      ],
      totalSize: 2,
    });
    render();
    const table = await screen.findByRole('table', { name: 'DNS records' });
    expect(rowTexts(table)).toEqual([
      ['sync', 'grafana.example.com', 'A', '10.0.0.1', 'external-dns'],
      ['sync', 'grafana.example.com', 'AAAA', '::1', 'external-dns'],
    ]);
    expect(
      errors.mock.calls.filter(call => String(call[0]).includes('same key')),
    ).toEqual([]);
    errors.mockRestore();
  });

  test('shows the origin namespace under the source', async () => {
    api.listFqdns.mockResolvedValue({
      fqdns: [
        makeFqdn({
          originRef: { kind: 'Service', namespace: 'obs', name: 'grafana' },
        }),
      ],
      totalSize: 1,
    });
    render();
    const namespace = await screen.findByText('obs');
    expect(namespace.closest('td')).toHaveTextContent('external-dns');
    expect(screen.getByText('1 FQDN')).toBeInTheDocument();
  });

  test('shows a dash for missing values', async () => {
    api.listFqdns.mockResolvedValue({
      fqdns: [makeFqdn({ syncStatus: '', targets: [], source: '' })],
      totalSize: 1,
    });
    render();
    const table = await screen.findByRole('table', { name: 'DNS records' });
    expect(rowTexts(table)).toEqual([
      ['—', 'grafana.example.com', 'A', '—', '—'],
    ]);
  });

  test('shows one target as itself and several targets as a list', async () => {
    api.listFqdns.mockResolvedValue({
      fqdns: [
        makeFqdn({ targets: ['10.0.0.1'] }),
        makeFqdn({
          name: 'loki.example.com',
          targets: ['10.0.0.2', '10.0.0.3'],
        }),
      ],
      totalSize: 2,
    });
    render();
    expect(await screen.findByText('grafana.example.com')).toBeInTheDocument();
    expect(screen.getByText('10.0.0.1')).toBeInTheDocument();
    expect(screen.getByText('10.0.0.2, 10.0.0.3')).toBeInTheDocument();
  });

  test('does not link a bookmark that is not http(s)', async () => {
    api.listFqdns.mockResolvedValue({
      fqdns: [
        makeFqdn({
          bookmark: { ...grafanaBookmark, url: 'data:text/html,hello' },
        }),
      ],
      totalSize: 1,
    });
    render();
    expect(await screen.findByText('grafana.example.com')).toBeInTheDocument();
    expect(screen.queryByRole('link')).not.toBeInTheDocument();
  });

  test('shows No DNS records for an empty list', async () => {
    api.listFqdns.mockResolvedValue({ fqdns: [], totalSize: 0 });
    render();
    expect(await screen.findByText('No DNS records')).toBeInTheDocument();
  });

  test('passes the filters to listFqdns', async () => {
    api.listFqdns.mockResolvedValue({ fqdns: [], totalSize: 0 });
    render();
    await screen.findByText('No DNS records');

    const user = userEvent.setup();
    await user.type(screen.getByRole('searchbox', { name: 'Search' }), 'graf');
    await user.type(screen.getByRole('textbox', { name: 'Source' }), 'service');
    await user.type(screen.getByRole('textbox', { name: 'Namespace' }), 'obs');

    await waitFor(() =>
      expect(api.listFqdns).toHaveBeenLastCalledWith('main', {
        search: 'graf',
        source: 'service',
        namespace: 'obs',
      }),
    );
  });

  test('Refresh reloads the list and shows the refresh time', async () => {
    api.listFqdns.mockResolvedValue({ fqdns: [], totalSize: 0 });
    render();
    expect(await screen.findByText(/Last refreshed/)).toBeInTheDocument();
    expect(api.listFqdns).toHaveBeenCalledTimes(1);

    api.listFqdns.mockResolvedValue({
      fqdns: [makeFqdn({ name: 'new.example.com' })],
      totalSize: 1,
    });
    await userEvent
      .setup()
      .click(screen.getByRole('button', { name: 'Refresh' }));

    expect(await screen.findByText('new.example.com')).toBeInTheDocument();
    expect(api.listFqdns).toHaveBeenCalledTimes(2);
  });

  test('shows the API error message', async () => {
    api.listFqdns.mockRejectedValue(new Error('portal "main" not found'));
    render();
    expect(
      await screen.findByText('portal "main" not found'),
    ).toBeInTheDocument();
  });

  test('backend 502 shows SRE Portal is unavailable', async () => {
    api.listFqdns.mockRejectedValue(new Error('SRE Portal is unavailable'));
    render();
    expect(
      await screen.findByText('SRE Portal is unavailable'),
    ).toBeInTheDocument();
  });

  test('a failed refresh keeps the last list and reports the error', async () => {
    api.listFqdns.mockResolvedValueOnce({
      fqdns: [makeFqdn()],
      totalSize: 1,
    });
    render();
    expect(await screen.findByText('grafana.example.com')).toBeInTheDocument();

    api.listFqdns.mockRejectedValue(new Error('SRE Portal is unavailable'));
    await userEvent
      .setup()
      .click(screen.getByRole('button', { name: 'Refresh' }));

    expect(
      await screen.findByText('SRE Portal is unavailable'),
    ).toBeInTheDocument();
    expect(screen.getByText('grafana.example.com')).toBeInTheDocument();
  });
});
