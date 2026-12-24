# Conventions

- Public exports use `@public` / `@packageDocumentation` JSDoc.
- Shared JSON types live in `@sreportal/plugin-sreportal-common`. camelCase fields, RFC3339 timestamps, proto enums as lowercase unions without the proto prefix.
- Backend maps Connect responses onto those types in `plugins/sreportal-backend/src/mappers.ts`. Frontend must not depend on protobuf-JSON field names.
- Do not edit `plugins/sreportal-backend/src/gen/**`. Regenerate with Buf after proto changes. Generated code is prettier-ignored.
- Frontend plugin default-exports the `createFrontendPlugin` instance from `src/index.ts`.
- Backend plugin default-exports the `createBackendPlugin` instance from `src/index.ts`.
- Each plugin package declares `backstage.role` and, for common, `configSchema`.
- Routes: `/sreportal` redirects to the default portal DNS page; sections are `/sreportal/:portalName/<section>` and gated by `PortalFeatures`.
- `GET /api/sreportal/health` is unauthenticated; other plugin routes use Backstage default auth.
- Missing `sreportal.baseUrl` fails backend startup. Trailing slash on `baseUrl` is stripped.
- Tests sit next to sources as `*.test.ts(x)`. Frontend plugin tests use `renderTestApp` and `src/testUtils.tsx`.
- UI copy is English.
- Prefer `@backstage/ui` primitives over new Material UI usage in the plugin.
