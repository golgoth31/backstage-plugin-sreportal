# Backstage plugin for SRE Portal

This repository is the **SRE Portal Backstage plugin**. It is **not a production Backstage deployment**.

The repository is a Yarn workspace for developing, testing, and later publishing the plugin packages. The Backstage app under `packages/` is a development harness that runs the plugins. It is not a second product.

## Design

The approved design is in [`docs/specs/2026-12-24-backstage-plugin-sreportal-design.md`](docs/specs/2026-12-24-backstage-plugin-sreportal-design.md).

Planned packages, all under `plugins/`:

| Package | Role |
|---|---|
| `@sreportal/plugin-sreportal` | Frontend plugin: pages and portal picker |
| `@sreportal/plugin-sreportal-backend` | Backend plugin: HTTP API under `/api/sreportal`, Connect client for SRE Portal |
| `@sreportal/plugin-sreportal-common` | Shared TypeScript types and config keys |

## Development

Requirements: Node.js `^24.15.0 || ^26.13.0` and Yarn 4 through Corepack.

```sh
yarn install
yarn tsc
yarn start
```
