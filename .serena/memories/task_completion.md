# Task completion

From the repo root, after a coding change:

1. `yarn tsc` (or `node .yarn/releases/yarn-4.13.0.cjs tsc`)
2. `yarn test` with `CI=true` if matching CI
3. `yarn lint:all`
4. `yarn prettier:check`
5. `yarn backstage-cli config:check` when config schema or `app-config*.yaml` changed

If proto files changed: `buf generate` in `proto/`, then the steps above.
If UI behaviour changed: exercise the harness (`yarn start`) or plugin standalone start.
E2E (`yarn test:e2e`) only when the change affects app-level flows.
