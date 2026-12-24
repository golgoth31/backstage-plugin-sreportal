# Backstage plugin for SRE Portal

This repository is the **SRE Portal Backstage plugin**. It is **not a production Backstage deployment**.

The repository is a Yarn workspace for developing, testing, and later publishing the plugin packages. The Backstage app under `packages/` is a development harness that runs the plugins. It is not a second product.

## Design

The approved design is in [`docs/specs/2026-12-24-backstage-plugin-sreportal-design.md`](docs/specs/2026-12-24-backstage-plugin-sreportal-design.md). The page layout is refined in [`docs/specs/2026-12-24-backstage-plugin-sreportal-layout-design.md`](docs/specs/2026-12-24-backstage-plugin-sreportal-layout-design.md).

Packages, all under `plugins/`:

| Package                               | Role                                                                           |
| ------------------------------------- | ------------------------------------------------------------------------------ |
| `@sreportal/plugin-sreportal`         | Frontend plugin: pages and portal picker                                       |
| `@sreportal/plugin-sreportal-backend` | Backend plugin: HTTP API under `/api/sreportal`, Connect client for SRE Portal |
| `@sreportal/plugin-sreportal-common`  | Shared TypeScript types and config keys (also holds the config schema)         |

## Install in another Backstage app

These steps target a Backstage app that uses the new backend system and the new frontend system. This repository's own harness (`packages/app` and `packages/backend`) is set up exactly this way.

The packages are marked `private` in this workspace and are not published yet. Until they are, make them available to your app through a workspace link, a tarball, or a private registry.

### 1. Add the packages

Add the frontend plugin to your app package and the backend plugin to your backend package. The common package is a dependency of both and is pulled in automatically.

```sh
yarn --cwd packages/app add @sreportal/plugin-sreportal
yarn --cwd packages/backend add @sreportal/plugin-sreportal-backend
```

### 2. Register the backend plugin

In `packages/backend/src/index.ts`:

```ts
backend.add(import('@sreportal/plugin-sreportal-backend'));
```

### 3. Install the frontend plugin

In `packages/app/src/App.tsx`, import the plugin and list it in `features`:

```tsx
import { createApp } from '@backstage/frontend-defaults';
import sreportalPlugin from '@sreportal/plugin-sreportal';

export default createApp({
  features: [
    // ...your other features
    sreportalPlugin,
  ],
});
```

If your app enables feature discovery (`app.packages: all` in `app-config.yaml`), the plugin is also picked up from `packages/app/package.json`. The explicit import is the one this harness uses. The plugin adds an "SRE Portal" page and its API client. The browser talks only to `/api/sreportal` on your Backstage backend. It never calls SRE Portal directly.

### 4. Configure

Add the following to your `app-config.yaml`:

```yaml
sreportal:
  baseUrl: https://sreportal.example.com
  # optional secrets
  token: ${SREPORTAL_TOKEN}
  apiKey: ${SREPORTAL_API_KEY}
```

| Key                 | Required | Visibility | Meaning                                                      |
| ------------------- | -------- | ---------- | ------------------------------------------------------------ |
| `sreportal.baseUrl` | yes      | backend    | SRE Portal origin. A trailing slash is accepted.             |
| `sreportal.token`   | no       | secret     | Sent as `Authorization: Bearer <token>` on SRE Portal calls. |
| `sreportal.apiKey`  | no       | secret     | Sent as `X-API-Key` on SRE Portal calls.                     |

- `sreportal.baseUrl` is required. A missing `baseUrl` fails backend startup.
- `sreportal.token` and `sreportal.apiKey` are optional secrets. Keep them out of committed config and inject them from the environment. If both are set, the backend sends both.
- The frontend never receives `baseUrl`, `token`, or `apiKey`. The browser only knows `/api/sreportal`.
- The config schema ships in `@sreportal/plugin-sreportal-common` (`config.d.ts`), so `backstage-cli config:check` validates these keys.

## Development

Requirements: Node.js `^24.15.0 || ^26.13.0`.

This repository vendors Yarn 4.13.0 in `.yarn/releases/` and selects it through `.yarnrc.yml`, so you do not need to install Yarn separately. Node 26 does not bundle Corepack. If you want Corepack to manage Yarn, install it yourself (for example `npm install --global corepack`, then `corepack enable`). Corepack reads `packageManager` in `package.json`, which pins `yarn@4.13.0`.

```sh
yarn install
yarn tsc
yarn test
yarn backstage-cli config:check
yarn start
```

The harness `app-config.yaml` points the plugin at a local SRE Portal:

```yaml
sreportal:
  baseUrl: http://127.0.0.1:8090
```

`yarn lint` compares against `origin/main`. Use `yarn lint:all` in a checkout without that remote.
