import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Outlet, Route, Routes } from 'react-router-dom';
import type { Scaler, ScalerList } from '@sreportal/plugin-sreportal-common';
import {
  createApiMock,
  makePortal,
  renderWithApi,
  type SreportalApiMock,
} from '../testUtils';
import { ScalersPage } from './ScalersPage';

function makeScaler(overrides: Partial<Scaler> = {}): Scaler {
  return {
    portal: 'main',
    kind: 'K8s',
    name: 'night-scale',
    uid: '',
    dryRun: false,
    stale: false,
    approximate: false,
    generation: 1,
    observedGeneration: 1,
    ready: 'True',
    readyReason: '',
    readyMessage: '',
    periodType: 'down',
    periodName: 'night',
    nextTransitionTimezone: '',
    inWindow: false,
    resourceTypes: [],
    namespaces: [],
    excludeNamespaces: [],
    projectId: '',
    region: '',
    periods: [],
    success: [],
    failed: [],
    steps: [],
    successCount: 0,
    failedCount: 0,
    scheduleError: '',
    failing: false,
    ...overrides,
  };
}

function makeList(overrides: Partial<ScalerList> = {}): ScalerList {
  return { scalers: [makeScaler()], syncError: '', ...overrides };
}

/** Stands in for `PortalLayout`, which shares the portal with the page. */
function LayoutStub() {
  return <Outlet context={{ portal: makePortal() }} />;
}

describe('ScalersPage', () => {
  let api: SreportalApiMock;

  beforeEach(() => {
    api = createApiMock();
  });

  function render() {
    return renderWithApi(
      <Routes>
        <Route path="/sreportal/:portalName" element={<LayoutStub />}>
          <Route index element={<ScalersPage />} />
        </Route>
      </Routes>,
      api,
      '/sreportal/main',
    );
  }

  test('shows a scaler with its kind, state and readiness', async () => {
    api.listScalers.mockResolvedValue(makeList());
    render();
    expect(await screen.findByText('night-scale')).toBeInTheDocument();
    expect(
      screen.getByRole('heading', { name: 'Scaler schedules' }),
    ).toBeInTheDocument();
    expect(screen.getByText('1 scaler')).toBeInTheDocument();
    const table = screen.getByRole('table', { name: 'Scalers' });
    expect(within(table).getByText('night-scale')).toBeInTheDocument();
    expect(within(table).getByText('K8s')).toBeInTheDocument();
    expect(within(table).getByText('down')).toBeInTheDocument();
    expect(
      within(table).getByRole('cell', { name: 'Ready' }),
    ).toBeInTheDocument();
    expect(within(table).getByText('No scheduled change')).toBeInTheDocument();
    expect(api.listScalers).toHaveBeenCalledWith('main', {
      search: undefined,
      kind: undefined,
      failingOnly: undefined,
    });
  });

  test('marks a failing scaler and counts its failed resources', async () => {
    api.listScalers.mockResolvedValue(
      makeList({
        scalers: [
          makeScaler({ failing: true, failedCount: 2, ready: 'False' }),
        ],
      }),
    );
    render();
    const table = await screen.findByRole('table', { name: 'Scalers' });
    expect(within(table).getByText('Failing')).toBeInTheDocument();
    expect(within(table).getByText('Not ready')).toBeInTheDocument();
    expect(within(table).getByText('2 failed')).toBeInTheDocument();
  });

  test('shows the next change with its timezone', async () => {
    api.listScalers.mockResolvedValue(
      makeList({
        scalers: [
          makeScaler({
            nextTransition: '2026-12-25T22:00:00Z',
            nextTransitionTimezone: 'Europe/Paris',
          }),
        ],
      }),
    );
    render();
    const table = await screen.findByRole('table', { name: 'Scalers' });
    expect(
      within(table).getByText(/Next change .*Europe\/Paris/),
    ).toBeInTheDocument();
  });

  test('says when no change is scheduled', async () => {
    api.listScalers.mockResolvedValue(makeList());
    render();
    expect(await screen.findByText('No scheduled change')).toBeInTheDocument();
  });

  test('shows the schedule error of a scaler', async () => {
    api.listScalers.mockResolvedValue(
      makeList({
        scalers: [makeScaler({ scheduleError: 'invalid cron expression' })],
      }),
    );
    render();
    expect(
      await screen.findByText('invalid cron expression'),
    ).toBeInTheDocument();
  });

  test('shows the sync error alongside the scalers', async () => {
    api.listScalers.mockResolvedValue(
      makeList({ syncError: 'cluster unreachable' }),
    );
    render();
    expect(await screen.findByText('night-scale')).toBeInTheDocument();
    expect(screen.getByText('cluster unreachable')).toBeInTheDocument();
  });

  test('renders one row per kind and name', async () => {
    const errors = jest.spyOn(console, 'error').mockImplementation(() => {});
    api.listScalers.mockResolvedValue(
      makeList({
        scalers: [
          makeScaler({ kind: 'K8s' }),
          makeScaler({ kind: 'Gcp' }),
          makeScaler({ kind: 'K8s', name: 'other', uid: 'u-1' }),
        ],
      }),
    );
    render();
    const table = await screen.findByRole('table', { name: 'Scalers' });
    expect(within(table).getAllByRole('row')).toHaveLength(4);
    expect(within(table).getAllByText('night-scale')).toHaveLength(2);
    expect(within(table).getByText('other')).toBeInTheDocument();
    expect(
      errors.mock.calls.filter(call => String(call[0]).includes('same key')),
    ).toEqual([]);
    errors.mockRestore();
  });

  test('shows No scalers for an empty list', async () => {
    api.listScalers.mockResolvedValue(makeList({ scalers: [] }));
    render();
    expect(await screen.findByText('No scalers')).toBeInTheDocument();
  });

  test('shows no empty state until the first load ends', async () => {
    api.listScalers.mockReturnValue(new Promise(() => {}));
    render();
    expect(screen.getByTestId('core-progress')).toBeInTheDocument();
    expect(screen.queryByText('No scalers')).not.toBeInTheDocument();
  });

  test('passes the search, kind and failing filters to listScalers', async () => {
    api.listScalers.mockResolvedValue(makeList({ scalers: [] }));
    render();
    await screen.findByText('No scalers');

    const user = userEvent.setup();
    await user.type(screen.getByRole('searchbox', { name: 'Search' }), 'night');
    await user.click(screen.getByRole('button', { name: /Kind/ }));
    await user.click(await screen.findByRole('option', { name: 'Gcp' }));
    await user.click(screen.getByRole('checkbox', { name: 'Failing only' }));

    await waitFor(() =>
      expect(api.listScalers).toHaveBeenLastCalledWith('main', {
        search: 'night',
        kind: 'Gcp',
        failingOnly: true,
      }),
    );
  });

  test('Refresh reloads the scalers and shows the refresh time', async () => {
    api.listScalers.mockResolvedValue(makeList({ scalers: [] }));
    render();
    expect(await screen.findByText(/Last refreshed/)).toBeInTheDocument();
    expect(api.listScalers).toHaveBeenCalledTimes(1);

    api.listScalers.mockResolvedValue(
      makeList({ scalers: [makeScaler({ name: 'morning-scale' })] }),
    );
    await userEvent
      .setup()
      .click(screen.getByRole('button', { name: 'Refresh' }));

    expect(await screen.findByText('morning-scale')).toBeInTheDocument();
    expect(api.listScalers).toHaveBeenCalledTimes(2);
  });

  test('shows the API error message', async () => {
    api.listScalers.mockRejectedValue(new Error('portal "main" not found'));
    render();
    expect(
      await screen.findByText('portal "main" not found'),
    ).toBeInTheDocument();
  });

  test('backend 502 shows SRE Portal is unavailable', async () => {
    api.listScalers.mockRejectedValue(new Error('SRE Portal is unavailable'));
    render();
    expect(
      await screen.findByText('SRE Portal is unavailable'),
    ).toBeInTheDocument();
  });

  test('a failed refresh keeps the last scalers and reports the error', async () => {
    api.listScalers.mockResolvedValueOnce(makeList());
    render();
    expect(await screen.findByText('night-scale')).toBeInTheDocument();

    api.listScalers.mockRejectedValue(new Error('SRE Portal is unavailable'));
    await userEvent
      .setup()
      .click(screen.getByRole('button', { name: 'Refresh' }));

    expect(
      await screen.findByText('SRE Portal is unavailable'),
    ).toBeInTheDocument();
    expect(screen.getByText('night-scale')).toBeInTheDocument();
  });
});
