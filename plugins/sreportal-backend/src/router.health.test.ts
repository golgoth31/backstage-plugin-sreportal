import http from 'node:http';
import { AddressInfo } from 'node:net';
import express from 'express';
import request from 'supertest';
import { createRouter } from './router';

async function withUpstream(
  handler: http.RequestListener,
  run: (baseUrl: string) => Promise<void>,
) {
  const server = http.createServer(handler);
  await new Promise<void>(resolve => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address() as AddressInfo;
  try {
    await run(`http://127.0.0.1:${port}`);
  } finally {
    server.closeAllConnections();
    await new Promise(resolve => server.close(resolve));
  }
}

async function appFor(baseUrl: string) {
  const app = express();
  app.use(await createRouter({ config: { baseUrl } }));
  return app;
}

describe('GET /health', () => {
  test('health is reachable without credentials and reports upstream', async () => {
    let upstreamUrl: string | undefined;
    let upstreamAuth: string | undefined;
    await withUpstream(
      (req, res) => {
        upstreamUrl = req.url;
        upstreamAuth = req.headers.authorization;
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ status: 'healthy' }));
      },
      async baseUrl => {
        const res = await request(await appFor(`${baseUrl}`)).get('/health');
        expect(res.status).toBe(200);
        expect(res.body).toEqual({ plugin: 'ok', sreportal: 'ok' });
        expect(upstreamUrl).toBe('/api/health');
        expect(upstreamAuth).toBeUndefined();
      },
    );
  });

  test('reports unavailable when upstream answers with another body', async () => {
    await withUpstream(
      (_req, res) => {
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ status: 'degraded' }));
      },
      async baseUrl => {
        const res = await request(await appFor(baseUrl)).get('/health');
        expect(res.status).toBe(200);
        expect(res.body).toEqual({ plugin: 'ok', sreportal: 'unavailable' });
      },
    );
  });

  test('reports unavailable when upstream returns a non-OK status', async () => {
    await withUpstream(
      (_req, res) => {
        res.writeHead(503, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ status: 'healthy' }));
      },
      async baseUrl => {
        const res = await request(await appFor(baseUrl)).get('/health');
        expect(res.status).toBe(200);
        expect(res.body).toEqual({ plugin: 'ok', sreportal: 'unavailable' });
      },
    );
  });

  test('reports unavailable when upstream is not valid JSON', async () => {
    await withUpstream(
      (_req, res) => {
        res.writeHead(200, { 'Content-Type': 'text/plain' });
        res.end('not json');
      },
      async baseUrl => {
        const res = await request(await appFor(baseUrl)).get('/health');
        expect(res.status).toBe(200);
        expect(res.body).toEqual({ plugin: 'ok', sreportal: 'unavailable' });
      },
    );
  });

  test('reports unavailable when upstream is unreachable', async () => {
    let closedUrl = '';
    await withUpstream(
      () => undefined,
      async baseUrl => {
        closedUrl = baseUrl;
      },
    );
    const res = await request(await appFor(closedUrl)).get('/health');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ plugin: 'ok', sreportal: 'unavailable' });
  });
});
