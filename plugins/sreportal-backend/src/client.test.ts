import http from 'node:http';
import { AddressInfo } from 'node:net';
import { createClient } from '@connectrpc/connect';
import { PortalService } from './gen/sreportal/v1/portal_pb';
import { createSreportalTransport } from './client';

type Captured = { headers: http.IncomingHttpHeaders; url?: string };

async function withUpstream(
  run: (baseUrl: string, captured: () => Captured) => Promise<void>,
) {
  let captured: Captured = { headers: {} };
  const server = http.createServer((req, res) => {
    captured = { headers: req.headers, url: req.url };
    req.resume();
    req.on('end', () => {
      // Empty body is a valid, empty ListPortalsResponse in the Connect proto codec.
      res.writeHead(200, { 'Content-Type': 'application/proto' });
      res.end();
    });
  });
  await new Promise<void>(resolve => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address() as AddressInfo;
  try {
    await run(`http://127.0.0.1:${port}`, () => captured);
  } finally {
    server.closeAllConnections();
    await new Promise(resolve => server.close(resolve));
  }
}

describe('createSreportalTransport', () => {
  test('both credentials are attached', async () => {
    await withUpstream(async (baseUrl, captured) => {
      const client = createClient(
        PortalService,
        createSreportalTransport({
          baseUrl,
          token: 'jwt-token',
          apiKey: 'secret-key',
        }),
      );
      await client.listPortals({});
      expect(captured().headers.authorization).toBe('Bearer jwt-token');
      expect(captured().headers['x-api-key']).toBe('secret-key');
    });
  });

  test('no credential headers are sent when none are configured', async () => {
    await withUpstream(async (baseUrl, captured) => {
      const client = createClient(
        PortalService,
        createSreportalTransport({ baseUrl }),
      );
      await client.listPortals({});
      expect(captured().headers.authorization).toBeUndefined();
      expect(captured().headers['x-api-key']).toBeUndefined();
    });
  });

  test('uses the Connect protocol and tolerates a trailing slash', async () => {
    await withUpstream(async (baseUrl, captured) => {
      const client = createClient(
        PortalService,
        createSreportalTransport({ baseUrl: `${baseUrl}/` }),
      );
      await client.listPortals({});
      expect(captured().url).toBe('/sreportal.v1.PortalService/ListPortals');
      expect(captured().headers['connect-protocol-version']).toBe('1');
      expect(captured().headers['content-type']).toBe('application/proto');
    });
  });
});
