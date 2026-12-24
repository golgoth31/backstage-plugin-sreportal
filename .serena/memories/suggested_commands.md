# Suggested commands

Yarn is vendored. If `yarn` is not on PATH:

```sh
node .yarn/releases/yarn-4.13.0.cjs <script>
```

- Install: `yarn install` (CI: `yarn install --immutable`)
- Harness app: `yarn start` (frontend `:3000`, backend `:7007`)
- Frontend plugin standalone: `yarn workspace @sreportal/plugin-sreportal start`
- Typecheck: `yarn tsc`
- Unit tests: `yarn test` (CI sets `CI=true`)
- Coverage: `yarn test:all`
- Lint: `yarn lint:all` (`yarn lint` is `--since origin/main`)
- Format check: `yarn prettier:check`
- Config schema: `yarn backstage-cli config:check`
- E2E: `yarn test:e2e` (starts app+backend unless already running)
- Proto generate: from `proto/`, `buf generate`
- Local SRE Portal expected at `http://127.0.0.1:8090` (`app-config.yaml`)
