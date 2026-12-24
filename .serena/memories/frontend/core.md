# Frontend plugin

Package: `plugins/sreportal` (`@sreportal/plugin-sreportal`, `backstage.role: frontend-plugin`).

- Entry: `src/index.ts` default-exports `sreportalPlugin` from `src/plugin.ts`.
- Plugin registers `ApiBlueprint` (`sreportalApiRef`) and `PageBlueprint` at `/sreportal`.
- API client: `src/api.ts` (`DefaultSreportalApi`) calls `/api/sreportal` via discovery + fetch. Never calls SRE Portal directly.
- Routes and feature-gated sections: `src/routes.ts` (`PORTAL_SECTIONS`).
- Page switch: `src/components/SreportalRoutes.tsx`.
- Portal selection helpers live in common; picker/layout in `src/components/`.
- Standalone dev app: `dev/index.tsx`.
- Depends on `@sreportal/plugin-sreportal-common` via `workspace:^`.

Shared types and feature flags: `mem:common/core`.
Backend HTTP contract: `mem:backend/core`.
