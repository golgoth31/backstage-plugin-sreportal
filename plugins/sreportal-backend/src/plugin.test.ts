import {
  mockCredentials,
  mockServices,
  startTestBackend,
} from '@backstage/backend-test-utils';
import http from 'node:http';
import { AddressInfo } from 'node:net';
import request from 'supertest';
import { sreportalPlugin } from './plugin';

describe('plugin', () => {
  test('GET /health is unauthenticated and reports the upstream state', async () => {
    const upstream = http.createServer((_req, res) => {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ status: 'healthy' }));
    });
    await new Promise<void>(resolve =>
      upstream.listen(0, '127.0.0.1', resolve),
    );
    const { port } = upstream.address() as AddressInfo;

    try {
      const { server } = await startTestBackend({
        features: [
          sreportalPlugin,
          mockServices.rootConfig.factory({
            data: { sreportal: { baseUrl: `http://127.0.0.1:${port}` } },
          }),
        ],
      });

      const res = await request(server)
        .get('/api/sreportal/health')
        .set('Authorization', mockCredentials.none.header());
      expect(res.status).toBe(200);
      expect(res.body).toEqual({ plugin: 'ok', sreportal: 'ok' });
    } finally {
      upstream.closeAllConnections();
      await new Promise(resolve => upstream.close(resolve));
    }
  });

  test('data routes require credentials and map transport errors to 502', async () => {
    const { server } = await startTestBackend({
      features: [
        sreportalPlugin,
        mockServices.rootConfig.factory({
          data: { sreportal: { baseUrl: 'http://127.0.0.1:1' } },
        }),
      ],
    });

    const anonymous = await request(server)
      .get('/api/sreportal/portals')
      .set('Authorization', mockCredentials.none.header());
    expect(anonymous.status).toBe(401);

    const authed = await request(server)
      .get('/api/sreportal/portals')
      .set('Authorization', mockCredentials.user.header());
    expect(authed.status).toBe(502);
    expect(authed.body).toEqual({ error: 'SRE Portal is unavailable' });
  });

  test('todo scaffold routes are gone', async () => {
    const { server } = await startTestBackend({
      features: [
        sreportalPlugin,
        mockServices.rootConfig.factory({
          data: { sreportal: { baseUrl: 'http://127.0.0.1:1' } },
        }),
      ],
    });
    const res = await request(server).get('/api/sreportal/todos');
    expect(res.status).toBe(404);
  });
});
