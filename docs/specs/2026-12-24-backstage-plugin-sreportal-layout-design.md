# Backstage plugin layout aligned with the SRE Portal web UI

- **Date**: 2026-12-24
- **Status**: Design — approved 2026-12-24
- **Size**: Small change. Restyle the existing plugin pages. No new API, no operator change.
- **Scope**: The SRE Portal plugin pages inside Backstage
- **Out of scope**: Changing the SRE Portal operator or its web UI; cloning the SRE Portal header and sidebar inside Backstage; iframe

## Intent

The user opened the Backstage demo and found the SRE Portal page off-center and visually unlike the SRE Portal web UI. They chose to keep the Backstage shell and restyle the plugin content to match that web UI.

## Goals

- Center the plugin content in a column equivalent to `max-w-screen-xl mx-auto`, with horizontal padding, instead of stretching to the right edge of the Backstage content area.
- Give each section a page header like the web UI: title on the left, refresh and a count on the right.
- Replace the DNS card grid with one dense table whose columns stay aligned across groups: status, FQDN, record type, target, source.
- Restyle Alerts, Status, Releases, Images, Network, and Scalers to the same dense list or table language as the corresponding SRE Portal pages.
- Keep the existing plugin behaviour: portal picker, feature-gated sections, filters, 30s poll, empty/loading/error states, read-only data.

## Non-goals

- Replacing the Backstage sidebar, theme, or sign-in.
- Copying `web/src` from the operator repository into the plugin.
- Adding SRE Portal pages the plugin does not already show, such as Statistics or MCP help.
- Changing plugin backend routes or SRE Portal APIs.

## Approaches

| Approach                                      | What it does                                                           | Result                                                                               |
| --------------------------------------------- | ---------------------------------------------------------------------- | ------------------------------------------------------------------------------------ |
| Keep Backstage chrome, restyle plugin content | Centered column, page titles, dense tables, same density as SRE Portal | **Chosen by the user.** The plugin stays a Backstage page and reads like SRE Portal. |
| Clone the SRE Portal app inside the plugin    | Own header and sidebar                                                 | Rejected: double navigation inside Backstage.                                        |
| Center the current cards only                 | Fix spacing, keep Backstage cards                                      | Rejected: the design mismatch remains.                                               |

## Design

The Backstage sidebar and page chrome stay. Inside `/sreportal`, the plugin layout becomes:

```
[ Backstage sidebar ]  [        centered column, max ~1280px        ]
                       Portal picker
                       DNS Alerts Status ...
                       DNS Links                    Refresh   N FQDNs
                       [ search ] [ source ] [ namespace ]
                       status | FQDN | type | target | source
                       group row
                       data rows
```

A bookmarked FQDN is a link in its row. The source cell also shows the origin namespace, which the namespace filter applies to.

Page titles follow the web UI:

| Section  | Title            |
| -------- | ---------------- |
| DNS      | DNS Links        |
| Alerts   | Active alerts    |
| Status   | System status    |
| Releases | Recent releases  |
| Images   | Image inventory  |
| Network  | Network policies |
| Scalers  | Scaler schedules |

Section navigation stays the current plugin tabs under the portal picker. The plugin does not add a second SRE Portal sidebar.

Visual language of the content: dense rows, compact filters, square-ish controls, monospace for targets and image refs. Colors follow the active Backstage theme so the plugin still belongs in the host app. The layout, titles, tables, and density follow SRE Portal.

Implementation stays in `backstage-plugin-sreportal`. Shared page chrome lives in the plugin layout and a small stylesheet owned by the frontend plugin. Existing tests keep covering data, filters, and empty states; layout tests cover the centered column and the DNS table columns.

## Builder calls

- Do not import the operator web app or add Tailwind/shadcn to the plugin.
- Use plugin CSS plus the Backstage components already in use, restyled to the SRE Portal density.
- Keep copy in English.
