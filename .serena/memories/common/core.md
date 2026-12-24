# Common library

Package: `plugins/sreportal-common` (`@sreportal/plugin-sreportal-common`, `backstage.role: common-library`).

- `src/types.ts` — normalized read models for the frontend JSON API.
- `src/features.ts` — `isFeatureEnabled`.
- `src/portalSelection.ts` — `selectDefaultPortal`.
- `config.d.ts` — Backstage config schema (`sreportal.baseUrl` backend, `token`/`apiKey` secret).
- No runtime dependency on Backstage frontend/backend APIs.
- Frontend and backend both depend on this package via `workspace:^`.
