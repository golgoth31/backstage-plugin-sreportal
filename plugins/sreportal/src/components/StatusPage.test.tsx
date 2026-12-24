import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Outlet, Route, Routes } from 'react-router-dom';
import type {
  Component,
  Incident,
  Maintenance,
} from '@sreportal/plugin-sreportal-common';
import {
  createApiMock,
  makePortal,
  renderWithApi,
  rowTexts,
  type SreportalApiMock,
} from '../testUtils';
import { StatusPage } from './StatusPage';

function makeComponent(overrides: Partial<Component> = {}): Component {
  return {
    name: 'api-gateway',
    displayName: 'API Gateway',
    description: '',
    group: 'Infrastructure',
    link: '',
    portalRef: 'main',
    declaredStatus: 'operational',
    computedStatus: 'degraded',
    activeIncidents: 0,
    dailyWorstStatus: [],
    ...overrides,
  };
}

function makeIncident(overrides: Partial<Incident> = {}): Incident {
  return {
    name: 'inc-1',
    title: 'Elevated latency',
    portalRef: 'main',
    components: ['api-gateway'],
    severity: 'major',
    currentPhase: 'investigating',
    updates: [
      {
        timestamp: '2026-12-24T10:00:00Z',
        phase: 'investigating',
        message: 'Looking into slow responses',
      },
    ],
    startedAt: '2026-12-24T09:55:00Z',
    durationMinutes: 5,
    ...overrides,
  };
}

function makeMaintenance(overrides: Partial<Maintenance> = {}): Maintenance {
  return {
    name: 'maint-1',
    title: 'Database upgrade',
    description: 'Upgrading PostgreSQL',
    portalRef: 'main',
    components: ['api-gateway'],
    scheduledStart: '2026-12-25T01:00:00Z',
    scheduledEnd: '2026-12-25T02:00:00Z',
    affectedStatus: 'maintenance',
    phase: 'upcoming',
    ...overrides,
  };
}

/** Stands in for `PortalLayout`, which shares the portal with the page. */
function LayoutStub() {
  return <Outlet context={{ portal: makePortal() }} />;
}

describe('StatusPage', () => {
  let api: SreportalApiMock;

  beforeEach(() => {
    api = createApiMock();
    api.listComponents.mockResolvedValue([]);
    api.listIncidents.mockResolvedValue([]);
    api.listMaintenances.mockResolvedValue([]);
  });

  function render() {
    return renderWithApi(
      <Routes>
        <Route path="/sreportal/:portalName" element={<LayoutStub />}>
          <Route index element={<StatusPage />} />
        </Route>
      </Routes>,
      api,
      '/sreportal/main',
    );
  }

  test('lists a degraded component under its group', async () => {
    api.listComponents.mockResolvedValue([makeComponent()]);
    render();
    expect(await screen.findByText('API Gateway')).toBeInTheDocument();
    const components = await screen.findByRole('table', { name: 'Components' });
    expect(rowTexts(components)).toEqual([['API Gateway', 'degraded', '—']]);
    expect(
      screen.getByRole('heading', { name: 'System status' }),
    ).toBeInTheDocument();
    expect(screen.getByText('1 component')).toBeInTheDocument();
    expect(screen.getByText('degraded')).toBeInTheDocument();
    expect(screen.getByText('Infrastructure')).toBeInTheDocument();
    expect(api.listComponents).toHaveBeenCalledWith('main');
    expect(api.listIncidents).toHaveBeenCalledWith('main');
    expect(api.listMaintenances).toHaveBeenCalledWith('main');
  });

  test('shows a multi-word status with spaces', async () => {
    api.listComponents.mockResolvedValue([
      makeComponent({ computedStatus: 'partial_outage' }),
    ]);
    render();
    expect(await screen.findByText('partial outage')).toBeInTheDocument();
  });

  test('falls back to the name and ungrouped without display data', async () => {
    api.listComponents.mockResolvedValue([
      makeComponent({ displayName: '', group: '' }),
    ]);
    render();
    expect(await screen.findByText('api-gateway')).toBeInTheDocument();
    expect(screen.getByText('Ungrouped')).toBeInTheDocument();
  });

  test('lists incidents with severity, phase and latest update', async () => {
    api.listIncidents.mockResolvedValue([makeIncident()]);
    render();
    expect(await screen.findByText('Elevated latency')).toBeInTheDocument();
    const incidents = await screen.findByRole('table', { name: 'Incidents' });
    expect(rowTexts(incidents)).toEqual([
      [
        'Elevated latency',
        'major',
        'investigating',
        expect.stringContaining('Looking into slow responses'),
      ],
    ]);
    expect(screen.getByText('Looking into slow responses')).toBeInTheDocument();
  });

  test('lists maintenances with phase and affected components', async () => {
    api.listMaintenances.mockResolvedValue([makeMaintenance()]);
    render();
    expect(await screen.findByText('Database upgrade')).toBeInTheDocument();
    const maintenances = await screen.findByRole('table', {
      name: 'Maintenances',
    });
    expect(rowTexts(maintenances)).toEqual([
      [
        'Database upgrade',
        'upcoming',
        expect.stringContaining('Upgrading PostgreSQL'),
      ],
    ]);
    expect(screen.getByText('Upgrading PostgreSQL')).toBeInTheDocument();
    expect(screen.getByText(/Components: api-gateway/)).toBeInTheDocument();
  });

  test('shows an explicit empty state for each section', async () => {
    render();
    expect(await screen.findByText('No components')).toBeInTheDocument();
    expect(screen.getByText('No incidents')).toBeInTheDocument();
    expect(screen.getByText('No maintenances')).toBeInTheDocument();
    expect(
      screen.getAllByRole('heading').map(heading => heading.textContent),
    ).toEqual(['System status', 'Components', 'Incidents', 'Maintenances']);
  });

  test('shows no empty state until the first load ends', async () => {
    api.listComponents.mockReturnValue(new Promise(() => {}));
    render();
    expect(screen.getByRole('button', { name: 'Refresh' })).toBeInTheDocument();
    expect(screen.queryByText('No components')).not.toBeInTheDocument();
    expect(screen.queryByText('No incidents')).not.toBeInTheDocument();
    expect(screen.queryByText(/Last refreshed/)).not.toBeInTheDocument();
  });

  test('Refresh reloads the three lists and shows the refresh time', async () => {
    render();
    expect(await screen.findByText(/Last refreshed/)).toBeInTheDocument();
    expect(api.listComponents).toHaveBeenCalledTimes(1);

    api.listComponents.mockResolvedValue([
      makeComponent({ displayName: 'Checkout' }),
    ]);
    await userEvent
      .setup()
      .click(screen.getByRole('button', { name: 'Refresh' }));

    expect(await screen.findByText('Checkout')).toBeInTheDocument();
    expect(api.listComponents).toHaveBeenCalledTimes(2);
    expect(api.listIncidents).toHaveBeenCalledTimes(2);
    expect(api.listMaintenances).toHaveBeenCalledTimes(2);
  });

  test('a failed list still shows the other two lists', async () => {
    api.listComponents.mockRejectedValue(new Error('components failed'));
    api.listIncidents.mockResolvedValue([makeIncident()]);
    api.listMaintenances.mockResolvedValue([makeMaintenance()]);
    render();
    expect(await screen.findByText('Elevated latency')).toBeInTheDocument();
    expect(screen.getByText('Database upgrade')).toBeInTheDocument();
    expect(screen.getByText('components failed')).toBeInTheDocument();
    expect(screen.queryByText(/Last refreshed/)).not.toBeInTheDocument();
    expect(screen.queryByText(/\d+ component/)).not.toBeInTheDocument();
    expect(screen.queryByText('API Gateway')).not.toBeInTheDocument();
  });

  test('shows the API error message', async () => {
    api.listIncidents.mockRejectedValue(new Error('portal "main" not found'));
    render();
    expect(
      await screen.findByText('portal "main" not found'),
    ).toBeInTheDocument();
  });

  test('backend 502 shows SRE Portal is unavailable', async () => {
    api.listComponents.mockRejectedValue(
      new Error('SRE Portal is unavailable'),
    );
    render();
    expect(
      await screen.findByText('SRE Portal is unavailable'),
    ).toBeInTheDocument();
  });

  test('a failed refresh keeps the last data and reports the error', async () => {
    api.listComponents.mockResolvedValueOnce([makeComponent()]);
    render();
    expect(await screen.findByText('API Gateway')).toBeInTheDocument();

    api.listComponents.mockRejectedValue(
      new Error('SRE Portal is unavailable'),
    );
    await userEvent
      .setup()
      .click(screen.getByRole('button', { name: 'Refresh' }));

    expect(
      await screen.findByText('SRE Portal is unavailable'),
    ).toBeInTheDocument();
    expect(screen.getByText('API Gateway')).toBeInTheDocument();
  });

  test('the refresh time stays at the list that stopped refreshing', async () => {
    const time = jest
      .spyOn(Date.prototype, 'toLocaleTimeString')
      .mockImplementation(function iso(this: Date) {
        return this.toISOString();
      });
    api.listComponents.mockResolvedValueOnce([makeComponent()]);
    render();
    const before = (await screen.findByText(/Last refreshed/)).textContent;

    api.listComponents.mockRejectedValue(new Error('components failed'));
    api.listIncidents.mockResolvedValue([makeIncident()]);
    await userEvent
      .setup()
      .click(screen.getByRole('button', { name: 'Refresh' }));

    expect(await screen.findByText('components failed')).toBeInTheDocument();
    expect(await screen.findByText('Elevated latency')).toBeInTheDocument();
    expect(screen.getByText(/Last refreshed/)).toHaveTextContent(before!);
    time.mockRestore();
  });
});
