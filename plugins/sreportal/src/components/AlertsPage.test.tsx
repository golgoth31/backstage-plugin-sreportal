import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Outlet, Route, Routes } from 'react-router-dom';
import type {
  Alert,
  AlertmanagerResource,
} from '@sreportal/plugin-sreportal-common';
import {
  createApiMock,
  makePortal,
  renderWithApi,
  rowTexts,
  type SreportalApiMock,
} from '../testUtils';
import { AlertsPage } from './AlertsPage';

function makeAlert(overrides: Partial<Alert> = {}): Alert {
  return {
    fingerprint: 'fp-1',
    labels: { alertname: 'HighErrorRate', severity: 'critical' },
    annotations: { summary: 'Error rate above 5%' },
    state: 'active',
    receivers: ['slack'],
    silencedBy: [],
    ...overrides,
  };
}

function makeResource(
  overrides: Partial<AlertmanagerResource> = {},
): AlertmanagerResource {
  return {
    name: 'main-alertmanager',
    namespace: 'monitoring',
    portalRef: 'main',
    localUrl: 'http://alertmanager.monitoring:9093',
    remoteUrl: '',
    alerts: [makeAlert()],
    silences: [],
    ready: true,
    ...overrides,
  };
}

/** Stands in for `PortalLayout`, which shares the portal with the page. */
function LayoutStub() {
  return <Outlet context={{ portal: makePortal() }} />;
}

describe('AlertsPage', () => {
  let api: SreportalApiMock;

  beforeEach(() => {
    api = createApiMock();
  });

  function render() {
    return renderWithApi(
      <Routes>
        <Route path="/sreportal/:portalName" element={<LayoutStub />}>
          <Route index element={<AlertsPage />} />
        </Route>
      </Routes>,
      api,
      '/sreportal/main',
    );
  }

  test('lists the Alertmanager resource and its active alert', async () => {
    api.listAlerts.mockResolvedValue([makeResource()]);
    render();
    const table = await screen.findByRole('table', {
      name: 'Alerts for main-alertmanager',
    });
    expect(rowTexts(table)).toEqual([
      ['HighErrorRate', 'active', 'severity=critical', 'Error rate above 5%'],
    ]);
    expect(
      screen.getByRole('heading', { name: 'Active alerts' }),
    ).toBeInTheDocument();
    expect(screen.getByText('1 alert')).toBeInTheDocument();
    expect(screen.getByText('main-alertmanager')).toBeInTheDocument();
    expect(
      within(table)
        .getAllByRole('columnheader')
        .map(header => header.textContent),
    ).toEqual(['Alert', 'State', 'Labels', 'Summary']);
    expect(api.listAlerts).toHaveBeenCalledWith('main', {
      search: undefined,
      state: undefined,
    });
  });

  test('renders one entry per alert fingerprint', async () => {
    const errors = jest.spyOn(console, 'error').mockImplementation(() => {});
    api.listAlerts.mockResolvedValue([
      makeResource({
        alerts: [
          makeAlert({ fingerprint: 'a' }),
          makeAlert({ fingerprint: 'b', state: 'suppressed' }),
        ],
      }),
    ]);
    render();
    const table = await screen.findByRole('table', {
      name: 'Alerts for main-alertmanager',
    });
    expect(within(table).getAllByText('HighErrorRate')).toHaveLength(2);
    const [, , second] = within(table).getAllByRole('row');
    expect(within(second).getByText('suppressed')).toBeInTheDocument();
    expect(
      errors.mock.calls.filter(call => String(call[0]).includes('same key')),
    ).toEqual([]);
    errors.mockRestore();
  });

  test('counts the alerts of all resources and says how many are active', async () => {
    api.listAlerts.mockResolvedValue([
      makeResource({
        alerts: [
          makeAlert({ fingerprint: 'a' }),
          makeAlert({ fingerprint: 'b', state: 'suppressed' }),
        ],
      }),
      makeResource({ name: 'other-alertmanager' }),
    ]);
    render();
    expect(await screen.findByText('3 alerts · 2 active')).toBeInTheDocument();
  });

  test('the count says when an Alertmanager was not read', async () => {
    api.listAlerts.mockResolvedValue([
      makeResource({ ready: false, alerts: [] }),
    ]);
    render();
    expect(
      await screen.findByText('0 alerts · 1 of 1 Alertmanager not ready'),
    ).toBeInTheDocument();
  });

  test('shows a dash for an alert without labels or summary', async () => {
    api.listAlerts.mockResolvedValue([
      makeResource({
        alerts: [makeAlert({ labels: { alertname: 'Bare' }, annotations: {} })],
      }),
    ]);
    render();
    const table = await screen.findByRole('table');
    expect(rowTexts(table)).toEqual([['Bare', 'active', '—', '—']]);
  });

  test('falls back to the fingerprint without an alertname label', async () => {
    api.listAlerts.mockResolvedValue([
      makeResource({
        alerts: [makeAlert({ fingerprint: 'fp-9', labels: { team: 'sre' } })],
      }),
    ]);
    render();
    expect(await screen.findByText('fp-9')).toBeInTheDocument();
    expect(screen.getByText('team=sre')).toBeInTheDocument();
  });

  test('marks an Alertmanager resource that is not ready', async () => {
    api.listAlerts.mockResolvedValue([makeResource({ ready: false })]);
    render();
    expect(await screen.findByText('Not ready')).toBeInTheDocument();
  });

  test('says when a resource has no alerts', async () => {
    api.listAlerts.mockResolvedValue([makeResource({ alerts: [] })]);
    render();
    expect(await screen.findByText('main-alertmanager')).toBeInTheDocument();
    expect(screen.getByText('No alerts')).toBeInTheDocument();
  });

  test('shows No Alertmanager resources for an empty list', async () => {
    api.listAlerts.mockResolvedValue([]);
    render();
    expect(
      await screen.findByText('No Alertmanager resources'),
    ).toBeInTheDocument();
    expect(screen.queryByText(/\d+ alert/)).not.toBeInTheDocument();
  });

  test('passes the search and state filters to listAlerts', async () => {
    api.listAlerts.mockResolvedValue([]);
    render();
    await screen.findByText('No Alertmanager resources');

    const user = userEvent.setup();
    await user.type(screen.getByRole('searchbox', { name: 'Search' }), 'err');
    await user.click(screen.getByRole('button', { name: /State/ }));
    await user.click(await screen.findByRole('option', { name: 'suppressed' }));

    await waitFor(() =>
      expect(api.listAlerts).toHaveBeenLastCalledWith('main', {
        search: 'err',
        state: 'suppressed',
      }),
    );
  });

  test('Refresh reloads the alerts and shows the refresh time', async () => {
    api.listAlerts.mockResolvedValue([]);
    render();
    expect(await screen.findByText(/Last refreshed/)).toBeInTheDocument();
    expect(api.listAlerts).toHaveBeenCalledTimes(1);

    api.listAlerts.mockResolvedValue([
      makeResource({
        alerts: [makeAlert({ labels: { alertname: 'NewOne' } })],
      }),
    ]);
    await userEvent
      .setup()
      .click(screen.getByRole('button', { name: 'Refresh' }));

    expect(await screen.findByText('NewOne')).toBeInTheDocument();
    expect(api.listAlerts).toHaveBeenCalledTimes(2);
  });

  test('shows the API error message', async () => {
    api.listAlerts.mockRejectedValue(new Error('portal "main" not found'));
    render();
    expect(
      await screen.findByText('portal "main" not found'),
    ).toBeInTheDocument();
    expect(screen.queryByText(/\d+ alert/)).not.toBeInTheDocument();
  });

  test('backend 502 shows SRE Portal is unavailable', async () => {
    api.listAlerts.mockRejectedValue(new Error('SRE Portal is unavailable'));
    render();
    expect(
      await screen.findByText('SRE Portal is unavailable'),
    ).toBeInTheDocument();
  });

  test('a failed refresh keeps the last alerts and reports the error', async () => {
    api.listAlerts.mockResolvedValueOnce([makeResource()]);
    render();
    expect(await screen.findByText('HighErrorRate')).toBeInTheDocument();

    api.listAlerts.mockRejectedValue(new Error('SRE Portal is unavailable'));
    await userEvent
      .setup()
      .click(screen.getByRole('button', { name: 'Refresh' }));

    expect(
      await screen.findByText('SRE Portal is unavailable'),
    ).toBeInTheDocument();
    expect(screen.getByText('HighErrorRate')).toBeInTheDocument();
  });
});
