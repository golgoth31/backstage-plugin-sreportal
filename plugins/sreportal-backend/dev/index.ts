import { createBackend } from '@backstage/backend-defaults';
import { mockServices } from '@backstage/backend-test-utils';

// Development setup for the plugin: a minimal backend with mocked auth.
//
// Set `sreportal.baseUrl` (and optionally `sreportal.token` / `sreportal.apiKey`)
// in app-config.local.yaml, then run `yarn start` in this package and try:
//
//   curl http://localhost:7007/api/sreportal/health

const backend = createBackend();

backend.add(mockServices.auth.factory());
backend.add(mockServices.httpAuth.factory());

backend.add(import('../src'));

backend.start();
