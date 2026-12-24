import { screen } from '@testing-library/react';
import { Route, Routes } from 'react-router-dom';
import type { Portal } from '@sreportal/plugin-sreportal-common';
import {
  allOn,
  createApiMock,
  makePortal,
  renderWithApi,
  type SreportalApiMock,
} from '../testUtils';
import { PortalLayout } from './PortalLayout';

describe('PortalLayout', () => {
  let api: SreportalApiMock;

  beforeEach(() => {
    api = createApiMock();
  });

  function renderLayout(
    overrides: Partial<Portal> = {},
    others: Portal[] = [],
    path: string = '/sreportal/main/links',
  ) {
    api.listPortals.mockResolvedValue([makePortal(overrides), ...others]);
    return renderWithApi(
      <Routes>
        <Route path="/sreportal/:portalName" element={<PortalLayout />}>
          <Route path="*" element={<div>section body</div>} />
        </Route>
      </Routes>,
      api,
      path,
    );
  }

  test('shows a link for every enabled feature', async () => {
    renderLayout();
    for (const name of [
      'DNS',
      'Alerts',
      'Status',
      'Releases',
      'Images',
      'Network',
      'Scalers',
    ]) {
      expect(await screen.findByRole('link', { name })).toBeInTheDocument();
    }
    expect(screen.getByText('section body')).toBeInTheDocument();
  });

  test('dns disabled hides the DNS nav item', async () => {
    renderLayout({ features: { ...allOn, dns: false } });
    expect(await screen.findByRole('link', { name: 'Alerts' })).toBeVisible();
    expect(screen.queryByRole('link', { name: 'DNS' })).not.toBeInTheDocument();
  });

  test('alerts disabled hides the Alerts nav item', async () => {
    renderLayout({ features: { ...allOn, alerts: false } });
    expect(await screen.findByRole('link', { name: 'DNS' })).toBeVisible();
    expect(
      screen.queryByRole('link', { name: 'Alerts' }),
    ).not.toBeInTheDocument();
  });

  test.each([
    ['statusPage', 'Status'],
    ['releases', 'Releases'],
    ['imageInventory', 'Images'],
    ['networkPolicy', 'Network'],
    ['cloudScaler', 'Scalers'],
  ] as const)('%s disabled hides the %s nav item', async (feature, label) => {
    renderLayout({ features: { ...allOn, [feature]: false } });
    expect(await screen.findByRole('link', { name: 'DNS' })).toBeVisible();
    expect(screen.queryByRole('link', { name: label })).not.toBeInTheDocument();
  });

  test('missing features show every nav item', async () => {
    renderLayout({ features: undefined });
    expect(await screen.findByRole('link', { name: 'Scalers' })).toBeVisible();
  });

  test('marks a remote portal as Remote', async () => {
    renderLayout({ remote: true, url: 'https://remote.example.com' });
    expect(await screen.findByText('Remote')).toBeInTheDocument();
  });

  test('marks a portal that is not ready as Not ready', async () => {
    renderLayout({ ready: false });
    expect(await screen.findByText('Not ready')).toBeInTheDocument();
  });

  test('a ready local portal has no marker', async () => {
    renderLayout();
    await screen.findByRole('link', { name: 'DNS' });
    expect(screen.queryByText('Remote')).not.toBeInTheDocument();
    expect(screen.queryByText('Not ready')).not.toBeInTheDocument();
  });

  test('shows the remote sync error', async () => {
    renderLayout({
      remote: true,
      remoteSync: {
        fqdnCount: 0,
        lastSyncError: 'dial tcp: connection refused',
      },
    });
    expect(
      await screen.findByText('dial tcp: connection refused'),
    ).toBeInTheDocument();
  });

  test('shows an unknown portal message', async () => {
    renderLayout({}, [], '/sreportal/missing/links');
    expect(
      await screen.findByText('Portal "missing" not found'),
    ).toBeInTheDocument();
  });

  test('backend 502 shows SRE Portal is unavailable', async () => {
    api.listPortals.mockRejectedValue(new Error('SRE Portal is unavailable'));
    renderWithApi(
      <Routes>
        <Route path="/sreportal/:portalName" element={<PortalLayout />}>
          <Route path="*" element={<div>section body</div>} />
        </Route>
      </Routes>,
      api,
      '/sreportal/main/links',
    );
    expect(
      await screen.findByText('SRE Portal is unavailable'),
    ).toBeInTheDocument();
  });

  test('wraps the portal chrome in the centered column', async () => {
    renderLayout();
    expect(await screen.findByTestId('sreportal-page')).toHaveClass(
      'sreportal-page',
    );
    expect(screen.getByText('section body')).toBeInTheDocument();
  });
});
