import type { Interceptor, Transport } from '@connectrpc/connect';
import { createConnectTransport } from '@connectrpc/connect-node';
import type { SreportalConfig } from './config';

/**
 * Creates a Connect (not gRPC-Web) transport to SRE Portal. `Authorization`
 * and `X-API-Key` headers are attached when `token` / `apiKey` are set.
 *
 * @public
 */
export function createSreportalTransport(cfg: SreportalConfig): Transport {
  const credentials: Interceptor = next => async req => {
    if (cfg.token) {
      req.header.set('Authorization', `Bearer ${cfg.token}`);
    }
    if (cfg.apiKey) {
      req.header.set('X-API-Key', cfg.apiKey);
    }
    return next(req);
  };

  return createConnectTransport({
    baseUrl: cfg.baseUrl.replace(/\/+$/, ''),
    httpVersion: '1.1',
    interceptors: [credentials],
  });
}
