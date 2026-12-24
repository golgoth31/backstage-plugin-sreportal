import { renderTestApp } from '@backstage/frontend-test-utils';
import type { Portal } from '@sreportal/plugin-sreportal-common';
import type { SreportalApi } from './api';
import plugin, { sreportalApiRef } from './index';
import { allOn, createApiMock, makePortal } from './testUtils';

describe('sreportal plugin', () => {
  it('is the default export with the sreportal plugin id', () => {
    expect(plugin.pluginId).toBe('sreportal');
  });

  it('provides the API and the page extensions', () => {
    expect(plugin.getExtension('api:sreportal')).toBeDefined();
    expect(plugin.getExtension('page:sreportal')).toBeDefined();
  });

  it('exports the API ref', () => {
    expect(sreportalApiRef.id).toBe('plugin.sreportal.service');
  });
});

describe('sreportal plugin in an app', () => {
  function renderApp(route: string, portals: Portal[]) {
    const api = createApiMock();
    api.listPortals.mockResolvedValue(portals);
    api.listFqdns.mockResolvedValue({ fqdns: [], totalSize: 0 });
    return renderTestApp({
      features: [plugin],
      initialRouteEntries: [route],
      apis: [[sreportalApiRef, api as unknown as SreportalApi]],
    });
  }

  it('redirects /sreportal to the default portal DNS page', async () => {
    const { findByText, findByRole } = renderApp('/sreportal', [makePortal()]);
    expect(await findByRole('link', { name: 'Releases' })).toBeInTheDocument();
    expect(await findByText('No DNS records')).toBeInTheDocument();
  });

  it('shows a disabled message for a feature the portal turns off', async () => {
    const { findByTestId, findByText } = renderApp('/sreportal/main/alerts', [
      makePortal({ features: { ...allOn, alerts: false } }),
    ]);
    expect(await findByTestId('sreportal-page')).toBeInTheDocument();
    expect(
      await findByText('Alerts is disabled for this portal'),
    ).toBeInTheDocument();
  });
});
