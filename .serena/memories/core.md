# Core

SRE Portal Backstage plugin repo. Not a production Backstage deployment.
`packages/app` + `packages/backend` are a development harness only.

## Source map

- `plugins/sreportal` — frontend plugin (`@sreportal/plugin-sreportal`). See `mem:frontend/core`.
- `plugins/sreportal-backend` — backend plugin (`@sreportal/plugin-sreportal-backend`). See `mem:backend/core`.
- `plugins/sreportal-common` — shared types, feature helpers, config schema. See `mem:common/core`.
- `packages/app`, `packages/backend` — harness. See `mem:harness/core`.
- `proto/` — vendored SRE Portal `.proto` files. Generated TS lives in `plugins/sreportal-backend/src/gen` (do not edit by hand).
- `docs/specs/2026-12-24-backstage-plugin-sreportal-design.md` — approved design.
- `README.md` — install guide for another Backstage app.

## Invariants

- Plugin id: `sreportal`. npm scope: `@sreportal`.
- Browser talks only to `/api/sreportal`. Backend talks to SRE Portal over Connect (not gRPC-Web).
- Frontend never receives `sreportal.baseUrl`, `token`, or `apiKey`.
- Plugin packages are `private` and unpublished.
- New frontend system (`createFrontendPlugin`) and new backend system (`createBackendPlugin`).
- Read-only: no write RPCs.

## Related memories

- Stack, package manager, version pins: `mem:tech_stack`
- Dev/test/lint commands: `mem:suggested_commands`
- Code and API conventions: `mem:conventions`
- Commands to run before considering a coding task done: `mem:task_completion`
