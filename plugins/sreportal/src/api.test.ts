import { DefaultSreportalApi, UNAVAILABLE_MESSAGE } from './api';

function jsonResponse(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

function setup(fetchImpl: jest.Mock) {
  const discoveryApi = {
    getBaseUrl: jest
      .fn()
      .mockResolvedValue('http://localhost:7007/api/sreportal'),
  };
  const fetchApi = { fetch: fetchImpl };
  return {
    api: new DefaultSreportalApi({ discoveryApi, fetchApi }),
    discoveryApi,
  };
}

describe('DefaultSreportalApi', () => {
  test('lists portals through the discovered base URL', async () => {
    const fetch = jest
      .fn()
      .mockResolvedValue(jsonResponse(200, { portals: [{ name: 'main' }] }));
    const { api, discoveryApi } = setup(fetch);

    await expect(api.listPortals()).resolves.toEqual([{ name: 'main' }]);
    expect(discoveryApi.getBaseUrl).toHaveBeenCalledWith('sreportal');
    expect(fetch).toHaveBeenCalledWith(
      'http://localhost:7007/api/sreportal/portals',
    );
  });

  test('encodes the portal and sends only set query parameters', async () => {
    const fetch = jest
      .fn()
      .mockResolvedValue(jsonResponse(200, { fqdns: [], totalSize: 0 }));
    const { api } = setup(fetch);

    await api.listFqdns('my portal', { search: 'api', source: '' });
    expect(fetch).toHaveBeenCalledWith(
      'http://localhost:7007/api/sreportal/portals/my%20portal/fqdns?search=api',
    );
  });

  test('maps camelCase queries to the backend snake_case parameters', async () => {
    const fetch = jest
      .fn()
      .mockResolvedValue(jsonResponse(200, { images: [], totalCount: 0 }));
    const { api } = setup(fetch);

    await api.listImages('main', {
      registryFilter: 'ghcr.io',
      tagTypeFilter: 'semver',
    });
    expect(fetch).toHaveBeenLastCalledWith(
      'http://localhost:7007/api/sreportal/portals/main/images?registry_filter=ghcr.io&tag_type_filter=semver',
    );

    fetch.mockResolvedValue(jsonResponse(200, { scalers: [], syncError: '' }));
    await api.listScalers('main', { failingOnly: true });
    expect(fetch).toHaveBeenLastCalledWith(
      'http://localhost:7007/api/sreportal/portals/main/scalers?failing_only=true',
    );
  });

  test('unwraps list envelopes', async () => {
    const fetch = jest
      .fn()
      .mockResolvedValueOnce(
        jsonResponse(200, { alertmanagers: [{ name: 'am' }] }),
      )
      .mockResolvedValueOnce(jsonResponse(200, { components: [{ name: 'c' }] }))
      .mockResolvedValueOnce(
        jsonResponse(200, { maintenances: [{ name: 'm' }] }),
      )
      .mockResolvedValueOnce(jsonResponse(200, { incidents: [{ name: 'i' }] }));
    const { api } = setup(fetch);

    await expect(api.listAlerts('main')).resolves.toEqual([{ name: 'am' }]);
    await expect(api.listComponents('main')).resolves.toEqual([{ name: 'c' }]);
    await expect(
      api.listMaintenances('main', { phase: 'upcoming' }),
    ).resolves.toEqual([{ name: 'm' }]);
    await expect(api.listIncidents('main')).resolves.toEqual([{ name: 'i' }]);
  });

  test('uses the backend error text for failures', async () => {
    const fetch = jest
      .fn()
      .mockResolvedValue(jsonResponse(403, { error: 'permission denied' }));
    const { api } = setup(fetch);

    await expect(api.listPortals()).rejects.toMatchObject({
      message: 'permission denied',
      status: 403,
    });
  });

  test('keeps the unavailable message on 502', async () => {
    const fetch = jest
      .fn()
      .mockResolvedValue(jsonResponse(502, { error: UNAVAILABLE_MESSAGE }));
    const { api } = setup(fetch);

    await expect(api.listPortals()).rejects.toMatchObject({
      message: UNAVAILABLE_MESSAGE,
      status: 502,
    });
  });

  test('a 502 with a non-JSON body is unavailable', async () => {
    const fetch = jest
      .fn()
      .mockResolvedValue(
        new Response('<html>Bad Gateway</html>', { status: 502 }),
      );
    const { api } = setup(fetch);

    await expect(api.listPortals()).rejects.toMatchObject({
      message: UNAVAILABLE_MESSAGE,
    });
  });

  test('other non-JSON failures report the status', async () => {
    const fetch = jest
      .fn()
      .mockResolvedValue(new Response('oops', { status: 500 }));
    const { api } = setup(fetch);

    await expect(api.listPortals()).rejects.toMatchObject({
      message: 'Request failed with status 500',
    });
  });

  test('a network failure is unavailable', async () => {
    const fetch = jest.fn().mockRejectedValue(new TypeError('Failed to fetch'));
    const { api } = setup(fetch);

    await expect(api.listPortals()).rejects.toMatchObject({
      message: UNAVAILABLE_MESSAGE,
    });
  });
});
