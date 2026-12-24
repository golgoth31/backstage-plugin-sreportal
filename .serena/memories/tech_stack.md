# Tech stack

- Language: TypeScript (`~5.9.0`), React 18, JSX `react-jsx`.
- Framework: Backstage `1.58.0` (`backstage.json`). New frontend + new backend systems.
- Package manager: Yarn 4.13.0 vendored at `.yarn/releases/yarn-4.13.0.cjs` (`yarnPath` in `.yarnrc.yml`). `yarn` is often missing from PATH; invoke with `node .yarn/releases/yarn-4.13.0.cjs`.
- Node engines: `^24.15.0 || ^26.13.0`. CI uses Node `24.15.0`.
- Workspaces: `packages/*`, `plugins/*`.
- Tests: Jest via `backstage-cli`, Testing Library, MSW in the frontend plugin, Playwright e2e.
- Lint/format: ESLint + Prettier via `@backstage/cli`. Prettier config is `@backstage/cli/config/prettier`.
- Backend RPC: `@connectrpc/connect` + `@connectrpc/connect-node` `2.4.2`, `@bufbuild/protobuf` `2.17.0`.
- Proto codegen: Buf (`buf` CLI). Config in `proto/buf.yaml` and `proto/buf.gen.yaml` (`buf.build/bufbuild/es:v2.17.0` → `plugins/sreportal-backend/src/gen`).
- UI: prefer `@backstage/ui`; Material UI remains in the harness app.
