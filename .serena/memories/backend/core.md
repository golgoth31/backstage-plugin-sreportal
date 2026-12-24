# Backend plugin

Package: `plugins/sreportal-backend` (`@sreportal/plugin-sreportal-backend`, `backstage.role: backend-plugin`).

- Entry: `src/index.ts` default-exports `sreportalPlugin` from `src/plugin.ts`.
- Config: `src/config.ts` reads `sreportal.baseUrl` (required), optional `token` / `apiKey`.
- Transport: `src/client.ts` uses Connect (`createConnectTransport`), HTTP/1.1. Sends `Authorization: Bearer` and/or `X-API-Key` when set.
- Router: `src/router.ts` mounts JSON routes under the plugin, maps Connect errors to HTTP statuses.
- Mapping: `src/mappers.ts` converts protobuf messages to common types.
- Generated clients: `src/gen/sreportal/v1/*_pb.ts` from vendored `proto/`.
- Health: `GET /health` is `allow: 'unauthenticated'` and proxies SRE Portal health.

JSON types consumed by the frontend: `mem:common/core`.
