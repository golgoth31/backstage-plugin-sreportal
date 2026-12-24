# Harness

`packages/app` and `packages/backend` exist to run the plugin locally. They are not a product.

- App uses `createApp` from `@backstage/frontend-defaults` and lists `sreportalPlugin` in `features` (`packages/app/src/App.tsx`).
- Backend adds `@sreportal/plugin-sreportal-backend` in `packages/backend/src/index.ts`.
- Local config: `app-config.yaml` (`sreportal.baseUrl: http://127.0.0.1:8090`). Production sample: `app-config.production.yaml`.
- Catalog landing page is overridden to `/`; plugin page is `/sreportal`.
- Docker image build: `packages/backend/Dockerfile`, host Node version must match the image Node version.
