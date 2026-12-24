# Backstage plugin for SRE Portal

- **Date**: 2026-12-24
- **Status**: Design — approved 2026-12-24
- **Size**: Project. A new plugin repository, three packages, a Backstage harness, and read-only pages for the SRE Portal APIs.
- **Scope**: A reusable Backstage plugin that shows SRE Portal data inside any Backstage app
- **Out of scope**: Changing the SRE Portal operator, CRDs, Connect API, or existing web UI; standing up a Backstage instance for a specific environment; catalog entity providers; TechDocs; Software Templates

## 1. Intent

A Backstage user opens the SRE Portal plugin and sees the same operational data SRE Portal already serves: portals, DNS names, alerts, status, releases, images, network flows, and scalers. SRE Portal stays the source of truth. The plugin is a Backstage frontend plus a thin backend that talks to an existing SRE Portal deployment.

The plugin is generic. Any Backstage app installs it and points it at an SRE Portal base URL. It does not depend on a particular cluster, hostname, or local checkout.

## 2. Goals

- Installable frontend and backend plugins that follow current Backstage conventions: new frontend system (`createFrontendPlugin`) and new backend system (`createBackendPlugin`).
- One configuration surface: `sreportal.baseUrl`, plus optional credentials for SRE Portal.
- The Backstage browser talks only to the plugin backend (`/api/sreportal`). The plugin backend talks to SRE Portal over the Connect protocol.
- Read-only pages for every SRE Portal read API that the current web UI already exposes, gated by each portal's feature flags.
- A portal picker. Data pages are scoped to the selected portal.
- Plugin UI uses Backstage UI components. Copy stays English, like SRE Portal.
- A development harness (Backstage app) lives with the plugin so the packages can be run and tested without a separate product repo.

## 3. Non-goals

- Replacing or embedding the existing SRE Portal React UI.
- Changing SRE Portal CORS, auth, proto, or Helm chart as a requirement of this plugin.
- Write operations: `AddRelease`, Status create/update/delete.
- `StreamFQDNs` live streaming. Pages poll the list RPCs.
- Operator metrics (`ListMetrics`), MCP help, emoji resolution, and version display.
- Catalog entity pages, annotations such as `backstage.io/kubernetes-id`, and ownership mapping.
- Multi-instance SRE Portal (`sreportal.instances[]`). Version 1 has one `baseUrl`.
- Publishing to npm as a release requirement of the first implementation. Packages are structured so they can be published later.

## 4. Anti-goals

- The Backstage frontend calling SRE Portal directly.
- Using the generic Backstage proxy as the integration path.
- An iframe of the SRE Portal UI.
- Duplicating SRE Portal discovery, storage, or reconciliation inside Backstage.

## 5. Constraints

- SRE Portal already exposes Connect handlers under `/sreportal.v1.*` on its web port. Connect JSON over HTTP is accepted by that server; the existing web UI happens to use gRPC-Web. The plugin backend uses Connect.
- SRE Portal CORS is off unless `--cors-allowed-origins` is set. The plugin must not require CORS.
- SRE Portal read RPCs are currently unauthenticated. Write RPCs can require an API key or JWT. The plugin is read-only, and still supports an optional backend credential so a locked-down SRE Portal can be used later without a plugin redesign.
- Portal feature flags (`dns`, `alerts`, `releases`, `networkPolicy`, `statusPage`, `imageInventory`, `cloudScaler`) come from `ListPortals`. The plugin hides a page or tab when the selected portal has that feature off.
- Backstage plugin packages follow ADR011 naming: frontend `plugin-<id>`, backend `plugin-<id>-backend`, shared `plugin-<id>-common`.
- Each package declares `backstage.role` and a `configSchema`.
- Frontend plugin package default-exports the `createFrontendPlugin` instance.

## 6. Approaches

| Approach                                | What it does                                                                 | Why it lost or won                                                                                                                                          |
| --------------------------------------- | ---------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Frontend only, browser calls SRE Portal | Plugin pages fetch SRE Portal from the user's browser.                       | Needs CORS, exposes the API to the browser, and cannot attach a backend-held credential.                                                                    |
| Backstage proxy only                    | `app-config.yaml` forwards `/api/proxy/sreportal` to SRE Portal.             | Weak fit for Connect/gRPC-Web, no place for protocol translation or portal feature gating.                                                                  |
| iframe of the SRE Portal UI             | Backstage shows the existing dashboard in a frame.                           | Outside the plugin model: theme, routing, and Backstage auth stay separate.                                                                                 |
| **Frontend + backend + common**         | Backend speaks Connect to SRE Portal and serves JSON to the frontend plugin. | **Chosen.** Matches Backstage's recommended path for an existing API, keeps CORS and credentials on the server, and stays installable in any Backstage app. |

## 7. Repository and packages

The plugin lives in a new repository `backstage-plugin-sreportal`, separate from the SRE Portal operator repository. That repository does not exist yet; creating it is part of implementation. The repository is a Backstage workspace whose purpose is to develop, test, and later publish the plugin packages. A generated Backstage app in that workspace is a harness, not a second product.

Builder call: npm scope `@sreportal`, repository name `backstage-plugin-sreportal`.

| Package                               | Role                                            | `backstage.role`  |
| ------------------------------------- | ----------------------------------------------- | ----------------- |
| `@sreportal/plugin-sreportal`         | Frontend plugin, pages, portal picker           | `frontend-plugin` |
| `@sreportal/plugin-sreportal-backend` | HTTP API under `/api/sreportal`, Connect client | `backend-plugin`  |
| `@sreportal/plugin-sreportal-common`  | Shared TypeScript types and config keys         | `common-library`  |

Plugin id: `sreportal`.

Frontend routes:

| Path                              | Page                                    |
| --------------------------------- | --------------------------------------- |
| `/sreportal`                      | Redirect to the default portal DNS page |
| `/sreportal/:portalName/links`    | DNS / bookmarks                         |
| `/sreportal/:portalName/alerts`   | Alerts                                  |
| `/sreportal/:portalName/status`   | Components, incidents, maintenances     |
| `/sreportal/:portalName/releases` | Releases                                |
| `/sreportal/:portalName/images`   | Image inventory                         |
| `/sreportal/:portalName/netpol`   | Network flows                           |
| `/sreportal/:portalName/scalers`  | Scalers                                 |

The sidebar entry is **SRE Portal**. Sub-navigation follows the selected portal's enabled features.

## 8. Configuration

```yaml
sreportal:
  baseUrl: https://sreportal.example.com
  # optional
  token: ${SREPORTAL_TOKEN}
  apiKey: ${SREPORTAL_API_KEY}
```

| Key                 | Visibility | Meaning                                                     |
| ------------------- | ---------- | ----------------------------------------------------------- |
| `sreportal.baseUrl` | backend    | SRE Portal origin, no trailing slash required               |
| `sreportal.token`   | secret     | Sent as `Authorization: Bearer …` on Connect calls when set |
| `sreportal.apiKey`  | secret     | Sent as `X-API-Key` when set                                |

If both `token` and `apiKey` are set, the backend sends both. Missing `baseUrl` fails plugin backend startup.

The frontend does not receive `baseUrl` or secrets. It only knows `/api/sreportal`.

## 9. Backend API

The backend plugin registers `pluginId: sreportal` and mounts JSON routes. Every route requires Backstage user or service credentials (Backstage default). The backend translates each call to the matching SRE Portal Connect RPC and returns JSON shaped for the UI.

| Plugin route                                       | SRE Portal RPC                             |
| -------------------------------------------------- | ------------------------------------------ |
| `GET /api/sreportal/portals`                       | `PortalService.ListPortals`                |
| `GET /api/sreportal/portals/:portal/fqdns`         | `DNSService.ListFQDNs`                     |
| `GET /api/sreportal/portals/:portal/alerts`        | `AlertmanagerService.ListAlerts`           |
| `GET /api/sreportal/portals/:portal/components`    | `StatusService.ListComponents`             |
| `GET /api/sreportal/portals/:portal/maintenances`  | `StatusService.ListMaintenances`           |
| `GET /api/sreportal/portals/:portal/incidents`     | `StatusService.ListIncidents`              |
| `GET /api/sreportal/portals/:portal/releases/days` | `ReleaseService.ListReleaseDays`           |
| `GET /api/sreportal/portals/:portal/releases`      | `ReleaseService.ListReleases`              |
| `GET /api/sreportal/portals/:portal/images`        | `ImageService.ListImages`                  |
| `GET /api/sreportal/portals/:portal/network-flows` | `NetworkPolicyService.ListNetworkPolicies` |
| `GET /api/sreportal/portals/:portal/scalers`       | `ScalerService.ListScalers`                |
| `GET /api/sreportal/health`                        | SRE Portal `GET /api/health`               |

Query parameters mirror the existing RPC filters (`search`, `namespace`, `source`, `state`, `kind`, `failing_only`, `day`, and the rest of each request message). The `:portal` path segment is sent as the RPC `portal` field.

Builder call: `ListFQDNs` and `ListReleases` are requested with `page_size=0` so the backend returns the full list for the current filters. The UI does not expose Connect page tokens in version 1.

Connect errors become HTTP errors with the Connect message. If SRE Portal is unreachable, the route returns 502 and the UI shows that SRE Portal is unavailable.

Builder call: `GET /api/sreportal/health` is unauthenticated. It returns plugin status and the result of SRE Portal `GET /api/health`. All data routes stay authenticated.

The backend uses `@connectrpc/connect` with the Connect transport (not gRPC-Web). Builder call: the plugin repository vendors the SRE Portal `.proto` files and generates TypeScript clients with Buf. A published proto package is not required. The plugin repository does not import the SRE Portal Go module or the existing `web/` app.

Builder call: `@sreportal/plugin-sreportal-common` exports normalized TypeScript types for the JSON the frontend consumes. The backend maps Connect responses onto those types. The frontend does not depend on protobuf-JSON field names.

## 10. Frontend behaviour

- On load, the plugin lists portals with `ListPortals` and an empty namespace filter.
- Builder call: routes and RPC filters use Portal `metadata.name`. The plugin does not put namespace in the URL. SRE Portal RPCs already key data by portal name.
- Default selection: `main` when it exists, otherwise the first ready portal, otherwise the first portal returned.
- Remote portals and not-ready portals stay in the picker, with a visible remote or not-ready mark. A remote sync error is shown on the data pages the same way SRE Portal surfaces `remote_sync`.
- If `ListPortals` returns no portal, the plugin shows an empty state.
- The user can switch portal. The URL keeps `:portalName`.
- Each page fetches through a Utility API that calls `/api/sreportal` with `fetchApi`.
- DNS page: grouped FQDN table, search, source and namespace filters. The FQDN is a link when `bookmark` has an http(s) URL.
- Alerts page: Alertmanager resources and active alerts, search and state filters.
- Status page: components, incidents, maintenances.
- Releases page: day picker from `ListReleaseDays`, list for the selected day. Shown when the portal has releases enabled.
- Images page: inventory grouped by registry, search and tag-type filters.
- Network flows page: nodes and edges as a table or matrix. A graph canvas is optional for the first version; the data contract is the existing RPC.
- Scalers page: table with name, kind, period, ready and next change, with search, kind and failing filters.
- Empty, loading, and error states are explicit. A disabled feature is omitted from navigation.
- Builder call: pages poll every 30 seconds, pause polling while the document is hidden, and show the last successful refresh time. A manual refresh control is also present. No Connect streaming in version 1.

The plugin does not reuse `web/src` from SRE Portal. That app is Vite + Tailwind + shadcn and is served by the operator. The Backstage plugin is a separate UI on Backstage UI.

Builder call: target the current Backstage release from `@backstage/create-app@latest` at implementation time, using the new frontend system. Prefer `@backstage/ui`. If a required primitive is missing, use the Backstage Material UI components already present in the app, and keep the page behaviour unchanged.

## 11. Auth and permissions

- Backstage authentication gates the plugin pages and `/api/sreportal` data routes.
- The plugin does not implement its own login.
- SRE Portal credentials, when configured, stay in the backend.
- Version 1 does not map Backstage users onto SRE Portal portal-level JWT claims. If a future SRE Portal release filters portals by JWT claims, the backend forwards `sreportal.token` and the UI shows only the portals that SRE Portal returns.

## 12. Testing

- Common: type and config-schema checks.
- Backend: router tests with a fake Connect upstream; missing `baseUrl`; Connect error mapping; credential headers when configured.
- Frontend: page tests with a mocked Utility API; portal feature gating; empty and error states.
- Harness: the workspace app starts with the frontend and backend plugins installed and `sreportal.baseUrl` pointing at a reachable SRE Portal or a local fake.

## 13. Decisions left to the builder

- Exact Backstage UI table and layout primitives, as long as the pages stay readable.
- Network-flow presentation (table versus matrix) for version 1.
- CI workflow details for the new plugin repository.

Calls already made in this document: repository name, npm scope, proto vendoring, JSON mapping, pagination, portal identifier, picker rules, polling, health route, and UI fallback.

## 14. Later, not in this design

- Catalog entity content that shows SRE Portal data for a component.
- Write actions.
- Multiple SRE Portal backends.
- Live `StreamFQDNs`.
- Publishing the packages and an install guide for existing Backstage apps.
