# Backstage plugin layout aligned with the SRE Portal web UI Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Restyle the existing SRE Portal Backstage plugin pages so the content is centered and reads with the same titles, density, and tables as the SRE Portal web UI, while the Backstage shell stays in place.

**Architecture:** Shared chrome lives in the frontend plugin: a centered `PageShell`, a `PageHeader`, and `plugins/sreportal/src/styles.css`. Each section page keeps its current data loading, filters, poll, and empty/error behaviour, and replaces Backstage cards with dense tables or rows. Colors follow the active Backstage theme. The operator repository is not modified.

**Tech Stack:** Existing `@sreportal/plugin-sreportal` package, `@backstage/ui`, plugin CSS, Jest and React Testing Library via `backstage-cli`. Yarn 4.13.0. Homebrew Node 26.15.1.

**Spec:** `docs/specs/2026-12-24-backstage-plugin-sreportal-layout-design.md`

## Global Constraints

- Work only in `/Users/david/orca/workspaces/sreportal/backstage-plugin-sreportal`. Do not modify the SRE Portal operator repository.
- Do not import the operator web app or add Tailwind or shadcn to the plugin.
- Use plugin CSS plus the Backstage components already in use, restyled to the SRE Portal density.
- Keep copy in English.
- Keep the existing plugin behaviour: portal picker, feature-gated sections, filters, 30s poll, empty/loading/error states, read-only data.
- Do not replace the Backstage sidebar, theme, or sign-in. Do not add a second SRE Portal sidebar. Section navigation stays the current plugin tabs.
- Do not add Statistics, MCP help, or any page the plugin does not already show.
- Do not change plugin backend routes or SRE Portal APIs.
- Colors follow the active Backstage theme. Do not hardcode the SRE Portal canvas colors `#f4f5f7` or `#0b0c0e`.
- Centered column: `max-width: 1280px`, `margin-inline: auto`, horizontal padding `16px`, vertical padding `24px`. This is the plugin equivalent of `max-w-screen-xl mx-auto`.
- Page titles, copied from the spec: DNS `DNS Links`, Alerts `Active alerts`, Status `System status`, Releases `Recent releases`, Images `Image inventory`, Network `Network policies`, Scalers `Scaler schedules`.
- DNS table columns, copied from the spec: status, FQDN, record type, target, source.
- Plugin commands use `PATH="$HOME/.cache/corepack-shims:$HOME/.cache/corepack-prefix/bin:/opt/homebrew/bin:$PATH"`.
- Non-TTY tests use `CI=true yarn test`. A checkout without `origin/main` uses `yarn lint:all`.
- Conventional commits. Do not push unless asked.

## Review Focus

- A Backstage content area narrower than 1280px still shows the plugin column with 16px side padding and no horizontal stretch past the content area. Task 1 pins the CSS.
- Two DNS rows that share an FQDN name and differ by record type both render, and the five columns stay aligned across groups. Task 3 pins this.
- A DNS bookmark whose URL is not `http` or `https` stays plain text. Task 3 keeps the existing guard.
- An empty section still shows its current empty copy after the restyle (`No DNS records`, `No Alertmanager resources`, `No alerts`, `No components`, `No releases`, `No images`, `No network flows`, `No scalers`). Each page task keeps that assertion.
- A feature turned off for the portal still shows `<Section> is disabled for this portal` inside the centered column. Task 1 pins this on the plugin app test.

## File structure

Paths are relative to `backstage-plugin-sreportal/`.

| Path                                                      | Responsibility                                                                |
| --------------------------------------------------------- | ----------------------------------------------------------------------------- |
| `plugins/sreportal/src/styles.css`                        | Centered column, page header, dense table, monospace, square controls         |
| `plugins/sreportal/src/components/PageShell.tsx`          | Centered column wrapper used by the layout and the index page                 |
| `plugins/sreportal/src/components/PageHeader.tsx`         | Section title on the left, Refresh, count, and last refresh time on the right |
| `plugins/sreportal/src/components/RefreshBar.tsx`         | Filter row only, after Task 2                                                 |
| `plugins/sreportal/src/components/PortalLayout.tsx`       | Portal picker and section tabs, wrapped in `PageShell`                        |
| `plugins/sreportal/src/components/SreportalIndexPage.tsx` | Index empty and error states, wrapped in `PageShell`                          |
| `plugins/sreportal/src/components/LinksPage.tsx`          | One DNS table with group rows                                                 |
| `plugins/sreportal/src/components/AlertsPage.tsx`         | Dense alert table per Alertmanager                                            |
| `plugins/sreportal/src/components/StatusPage.tsx`         | Dense component, incident, and maintenance rows                               |
| `plugins/sreportal/src/components/ReleasesPage.tsx`       | Dense release table                                                           |
| `plugins/sreportal/src/components/ImagesPage.tsx`         | Dense image table grouped by registry                                         |
| `plugins/sreportal/src/components/NetworkFlowsPage.tsx`   | Existing flow table, restyled header and density                              |
| `plugins/sreportal/src/components/ScalersPage.tsx`        | Dense scaler table                                                            |
| `plugins/sreportal/package.json`                          | Keep CSS imports: `"sideEffects": ["**/*.css"]`                               |
| `plugins/sreportal/src/components/SreportalRoutes.tsx`    | Import `../styles.css` so the lazy page loads the stylesheet                  |

`PageShell` signature:

```ts
export function PageShell(props: {
  children: React.ReactNode;
}): React.JSX.Element;
```

It renders `<div className="sreportal-page" data-testid="sreportal-page">{children}</div>`.

`PageHeader` signature:

```ts
export function PageHeader(props: {
  title: string;
  count?: string;
  refreshedAt: Date | undefined;
  onRefresh: () => void;
}): React.JSX.Element;
```

It renders an `h1` with `title`, a `Refresh` button, `count` when provided, and `Last refreshed <time>` when `refreshedAt` is set.

Count strings, shown only after a successful load (`data` is defined):

| Section  | Count                                                         |
| -------- | ------------------------------------------------------------- |
| DNS      | `1 FQDN` or `N FQDNs` from the loaded list length             |
| Alerts   | `1 alert` or `N alerts`, summed across Alertmanager resources |
| Status   | `1 component` or `N components`                               |
| Releases | `1 release` or `N releases` for the selected day              |
| Images   | `1 image` or `N images`                                       |
| Network  | `N nodes · M edges`, using the existing `plural` helper       |
| Scalers  | `1 scaler` or `N scalers`                                     |

---

### Task 1: Centered page shell

**Files:**

- Create: `plugins/sreportal/src/styles.css`
- Create: `plugins/sreportal/src/components/PageShell.tsx`
- Create: `plugins/sreportal/src/components/PageShell.test.tsx`
- Create: `plugins/sreportal/src/styles.test.ts`
- Modify: `plugins/sreportal/src/components/PortalLayout.tsx`
- Modify: `plugins/sreportal/src/components/SreportalIndexPage.tsx`
- Modify: `plugins/sreportal/src/components/SreportalRoutes.tsx`
- Modify: `plugins/sreportal/src/plugin.test.ts`
- Modify: `plugins/sreportal/package.json`
- Modify: `docs/specs/2026-12-24-backstage-plugin-sreportal-layout-design.md` (already approved; include it in the commit)

**Interfaces:**

- Consumes: nothing from later tasks
- Produces: `PageShell`, class `sreportal-page`, `data-testid="sreportal-page"`, stylesheet `plugins/sreportal/src/styles.css`

- [ ] **Step 1: Write the failing tests**

`plugins/sreportal/src/styles.test.ts` reads the stylesheet from disk:

```ts
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const css = readFileSync(join(__dirname, 'styles.css'), 'utf8');

test('centers the plugin column at 1280px with SRE Portal padding', () => {
  expect(css).toMatch(/\.sreportal-page\s*\{[^}]*max-width:\s*1280px/);
  expect(css).toMatch(/\.sreportal-page\s*\{[^}]*margin-inline:\s*auto/);
  expect(css).toMatch(/\.sreportal-page\s*\{[^}]*padding:\s*24px 16px/);
  expect(css).toMatch(/\.sreportal-page\s*\{[^}]*width:\s*100%/);
  expect(css).toMatch(/\.sreportal-page\s*\{[^}]*box-sizing:\s*border-box/);
});
```

`plugins/sreportal/src/components/PageShell.test.tsx`:

```ts
test('renders children inside the centered column', () => {
  render(
    <PageShell>
      <p>section body</p>
    </PageShell>,
  );
  const shell = screen.getByTestId('sreportal-page');
  expect(shell).toHaveClass('sreportal-page');
  expect(shell).toHaveTextContent('section body');
});
```

Add to `PortalLayout.test.tsx`:

```ts
test('wraps the portal chrome in the centered column', async () => {
  renderLayout();
  expect(await screen.findByTestId('sreportal-page')).toHaveClass(
    'sreportal-page',
  );
  expect(screen.getByText('section body')).toBeInTheDocument();
});
```

Add to `SreportalIndexPage.test.tsx`:

```ts
test('empty portal list stays inside the centered column', async () => {
  api.listPortals.mockResolvedValue([]);
  render();
  expect(await screen.findByText('No portals available')).toBeInTheDocument();
  expect(screen.getByTestId('sreportal-page')).toBeInTheDocument();
});
```

In `plugin.test.ts`, the existing disabled-feature test opens `/sreportal/main/alerts` with alerts turned off. Destructure `findByTestId` as well as `findByText`, and add:

```ts
expect(await findByTestId('sreportal-page')).toBeInTheDocument();
expect(
  await findByText('Alerts is disabled for this portal'),
).toBeInTheDocument();
```

- [ ] **Step 2: Run the tests and confirm they fail**

Run:

```bash
export PATH="$HOME/.cache/corepack-shims:$HOME/.cache/corepack-prefix/bin:/opt/homebrew/bin:$PATH"
cd /Users/david/orca/workspaces/sreportal/backstage-plugin-sreportal
CI=true yarn test plugins/sreportal/src/styles.test.ts plugins/sreportal/src/components/PageShell.test.tsx plugins/sreportal/src/components/PortalLayout.test.tsx plugins/sreportal/src/components/SreportalIndexPage.test.tsx plugins/sreportal/src/plugin.test.ts --watchAll=false
```

Expected: FAIL because `styles.css`, `PageShell`, and `sreportal-page` do not exist.

- [ ] **Step 3: Implement the shell**

Create `PageShell` with the signature above.

Create `styles.css`. The `.sreportal-page` rule is:

```css
.sreportal-page {
  box-sizing: border-box;
  width: 100%;
  max-width: 1280px;
  margin-inline: auto;
  padding: 24px 16px;
}
```

Also add, in the same file, the shared density rules later tasks will use. Borders use `color-mix(in srgb, currentColor 16%, transparent)`. Controls and tables use `border-radius: 0`. Table rows use a compact line height. `.sreportal-mono` uses `ui-monospace, SFMono-Regular, Menlo, monospace`. Do not set a page background color.

Wrap every return of `PortalLayout` and `SreportalIndexPage` in `PageShell`, including loading, missing portal, and error states.

In `SreportalRoutes.tsx`, add `import '../styles.css';`.

In `plugins/sreportal/package.json`, set `"sideEffects": ["**/*.css"]` so the bundler keeps the stylesheet. The current value `false` would drop a CSS import.

- [ ] **Step 4: Run the tests and confirm they pass**

Run the same command as Step 2. Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add docs/specs/2026-12-24-backstage-plugin-sreportal-layout-design.md \
  docs/superpowers/plans/2026-12-24-backstage-plugin-sreportal-layout.md \
  plugins/sreportal/src/styles.css \
  plugins/sreportal/src/styles.test.ts \
  plugins/sreportal/src/components/PageShell.tsx \
  plugins/sreportal/src/components/PageShell.test.tsx \
  plugins/sreportal/src/components/PortalLayout.tsx \
  plugins/sreportal/src/components/PortalLayout.test.tsx \
  plugins/sreportal/src/components/SreportalIndexPage.tsx \
  plugins/sreportal/src/components/SreportalIndexPage.test.tsx \
  plugins/sreportal/src/components/SreportalRoutes.tsx \
  plugins/sreportal/src/plugin.test.ts \
  plugins/sreportal/package.json
git commit -m "feat: center the SRE Portal plugin column"
```

---

### Task 2: Page headers

**Files:**

- Create: `plugins/sreportal/src/components/PageHeader.tsx`
- Create: `plugins/sreportal/src/components/PageHeader.test.tsx`
- Modify: `plugins/sreportal/src/components/RefreshBar.tsx`
- Modify: `plugins/sreportal/src/components/LinksPage.tsx`
- Modify: `plugins/sreportal/src/components/AlertsPage.tsx`
- Modify: `plugins/sreportal/src/components/StatusPage.tsx`
- Modify: `plugins/sreportal/src/components/ReleasesPage.tsx`
- Modify: `plugins/sreportal/src/components/ImagesPage.tsx`
- Modify: `plugins/sreportal/src/components/NetworkFlowsPage.tsx`
- Modify: `plugins/sreportal/src/components/ScalersPage.tsx`
- Modify: the seven page test files
- Modify: `plugins/sreportal/src/styles.css`

**Interfaces:**

- Consumes: `PageShell` from Task 1
- Produces: `PageHeader` with the signature above. `RefreshBar` becomes `{ children?: React.ReactNode }` and renders only the filter controls.

- [ ] **Step 1: Write the failing tests**

`PageHeader.test.tsx`:

```ts
test('shows the title, refresh, count, and last refresh time', async () => {
  const onRefresh = jest.fn();
  render(
    <PageHeader
      title="DNS Links"
      count="4 FQDNs"
      refreshedAt={new Date('2026-12-24T12:00:00Z')}
      onRefresh={onRefresh}
    />,
  );
  expect(
    screen.getByRole('heading', { name: 'DNS Links' }),
  ).toBeInTheDocument();
  expect(screen.getByText('4 FQDNs')).toBeInTheDocument();
  expect(screen.getByText(/Last refreshed/)).toBeInTheDocument();
  await userEvent
    .setup()
    .click(screen.getByRole('button', { name: 'Refresh' }));
  expect(onRefresh).toHaveBeenCalledTimes(1);
});
```

Add one title assertion to each page test, after the first successful render:

- LinksPage, in `renders grouped FQDNs and bookmark cards`: `DNS Links` and `4 FQDNs`
- AlertsPage, in `lists the Alertmanager resource and its active alert`: `Active alerts` and `1 alert`
- StatusPage, in `lists a degraded component under its group`: `System status` and `1 component`
- ReleasesPage, in `shows the entries of the latest day by default`: `Recent releases` and `1 release`
- ImagesPage, in `groups the images by registry`: `Image inventory` and `3 images`
- NetworkFlowsPage, in `lists an edge with its endpoints, type and usage`: `Network policies` and `0 nodes · 1 edge`
- ScalersPage, in `shows a scaler with its kind, state and readiness`: `Scaler schedules` and `1 scaler`

Keep the existing `Refresh` and `Last refreshed` assertions. They now come from `PageHeader`.

- [ ] **Step 2: Run the tests and confirm they fail**

Run:

```bash
CI=true yarn test plugins/sreportal/src/components/PageHeader.test.tsx plugins/sreportal/src/components/LinksPage.test.tsx plugins/sreportal/src/components/AlertsPage.test.tsx plugins/sreportal/src/components/StatusPage.test.tsx plugins/sreportal/src/components/ReleasesPage.test.tsx plugins/sreportal/src/components/ImagesPage.test.tsx plugins/sreportal/src/components/NetworkFlowsPage.test.tsx plugins/sreportal/src/components/ScalersPage.test.tsx --watchAll=false
```

Expected: FAIL because the titles and `PageHeader` are missing.

- [ ] **Step 3: Implement the headers**

Create `PageHeader`. Move the Refresh button and last-refresh text out of `RefreshBar`. `RefreshBar` keeps only `children` and renders them in a compact filter row with class `sreportal-filters`.

Each page renders `PageHeader` first, then `RefreshBar` when it has filters, then the existing body. Status has no filters, so it renders only `PageHeader`.

Show `count` only when the page has loaded data. Hide it while the first load is in progress and when the first load failed with no data. After a failed refresh, keep the previous count because the previous data stays on screen.

Network moves the existing `N nodes · M edges` line into the header count and removes the duplicate line above the table.

Add `.sreportal-header` to `styles.css`: flex row, title on the left, actions on the right, wrap on a narrow width.

- [ ] **Step 4: Run the tests and confirm they pass**

Run the same command as Step 2. Expected: PASS. Then run `CI=true yarn test --watchAll=false` and expect the full frontend suite to pass.

- [ ] **Step 5: Commit**

```bash
git add plugins/sreportal/src/components/PageHeader.tsx \
  plugins/sreportal/src/components/PageHeader.test.tsx \
  plugins/sreportal/src/components/RefreshBar.tsx \
  plugins/sreportal/src/components/LinksPage.tsx \
  plugins/sreportal/src/components/AlertsPage.tsx \
  plugins/sreportal/src/components/StatusPage.tsx \
  plugins/sreportal/src/components/ReleasesPage.tsx \
  plugins/sreportal/src/components/ImagesPage.tsx \
  plugins/sreportal/src/components/NetworkFlowsPage.tsx \
  plugins/sreportal/src/components/ScalersPage.tsx \
  plugins/sreportal/src/components/*.test.tsx \
  plugins/sreportal/src/styles.css
git commit -m "feat: add SRE Portal page headers to the plugin"
```

---

### Task 3: DNS table

**Files:**

- Modify: `plugins/sreportal/src/components/LinksPage.tsx`
- Modify: `plugins/sreportal/src/components/LinksPage.test.tsx`
- Modify: `plugins/sreportal/src/styles.css`

**Interfaces:**

- Consumes: `PageHeader`, `RefreshBar`, `groupFqdns`, `formatTargets`, `safeLink`
- Produces: one HTML table with class `sreportal-table`, accessible name `DNS records`, columns `Status`, `FQDN`, `Record type`, `Target`, `Source`

- [ ] **Step 1: Write the failing tests**

Replace the card assertions in `LinksPage.test.tsx`.

```ts
test('renders one DNS table with aligned columns and group rows', async () => {
  api.listFqdns.mockResolvedValue({
    fqdns: [
      makeFqdn({ bookmark: grafanaBookmark, syncStatus: 'sync' }),
      makeFqdn({ name: 'loki.example.com', groups: ['Observability'] }),
      makeFqdn({ name: 'argo.example.com', groups: ['Delivery'] }),
      makeFqdn({ name: 'misc.example.com', groups: [] }),
    ],
    totalSize: 4,
  });
  render();
  const table = await screen.findByRole('table', { name: 'DNS records' });
  expect(
    within(table)
      .getAllByRole('columnheader')
      .map(header => header.textContent),
  ).toEqual(['Status', 'FQDN', 'Record type', 'Target', 'Source']);
  expect(
    screen.getByRole('link', { name: 'grafana.example.com' }),
  ).toHaveAttribute('href', 'https://grafana.example.com/');
  expect(screen.getAllByRole('heading').map(h => h.textContent)).toEqual([
    'DNS Links',
    'Delivery',
    'Observability',
    'Ungrouped',
  ]);
  expect(screen.queryByRole('grid')).not.toBeInTheDocument();
  expect(
    screen.getByRole('heading', { name: 'DNS Links' }),
  ).toBeInTheDocument();
  expect(screen.getByText('4 FQDNs')).toBeInTheDocument();
});

test('renders one row per name and record type in a group', async () => {
  api.listFqdns.mockResolvedValue({
    fqdns: [
      makeFqdn({ recordType: 'A', targets: ['10.0.0.1'] }),
      makeFqdn({ recordType: 'AAAA', targets: ['::1'] }),
    ],
    totalSize: 2,
  });
  render();
  const table = await screen.findByRole('table', { name: 'DNS records' });
  expect(within(table).getAllByText('grafana.example.com')).toHaveLength(2);
  expect(within(table).getByText('A')).toBeInTheDocument();
  expect(within(table).getByText('AAAA')).toBeInTheDocument();
  expect(within(table).getByText('10.0.0.1')).toBeInTheDocument();
  expect(within(table).getByText('::1')).toBeInTheDocument();
});
```

Keep the existing tests for targets, non-http bookmarks, empty list, filters, refresh, and errors. The bookmark test still expects no link for a `data:` URL. The target test still expects `10.0.0.1` and `10.0.0.2, 10.0.0.3`.

Add:

```ts
test('shows the sync status of a row', async () => {
  api.listFqdns.mockResolvedValue({
    fqdns: [makeFqdn({ syncStatus: 'sync' })],
    totalSize: 1,
  });
  render();
  const table = await screen.findByRole('table', { name: 'DNS records' });
  expect(within(table).getByText('sync')).toBeInTheDocument();
});
```

- [ ] **Step 2: Run the test and confirm it fails**

Run: `CI=true yarn test plugins/sreportal/src/components/LinksPage.test.tsx --watchAll=false`

Expected: FAIL because the page still renders a card grid and has no `DNS records` table.

- [ ] **Step 3: Replace the card grid with one table**

Remove `FqdnCard`, `Card`, and `Grid`. Render one `<table className="sreportal-table" aria-label="DNS records">` with a header row and, for each group from `groupFqdns`, a group row whose cell spans the five columns and contains the group name as a heading, then one data row per FQDN.

Row key stays `` `${fqdn.name}/${fqdn.recordType}` ``. An FQDN that belongs to two groups still appears in both groups, as `groupFqdns` already does.

Cells:

- Status: `fqdn.syncStatus`, or `—` when it is empty
- FQDN: a link named with `fqdn.name` when `safeLink(fqdn.bookmark?.url)` returns a URL, otherwise the name as text. If `fqdn.description` is non-empty, show it under the name.
- Record type: `fqdn.recordType`
- Target: `formatTargets(fqdn.targets)` with class `sreportal-mono`, or `—` when there is no target
- Source: `fqdn.source`

Keep search, source, and namespace filters. A bookmark stays a link on the FQDN cell, which is the current plugin behaviour. Do not add a separate bookmark grid, a group filter, or a copy column.

In `styles.css`, make `.sreportal-table` full width, `table-layout: fixed`, collapsed borders, and compact cells. Target and FQDN cells wrap long values.

- [ ] **Step 4: Run the test and confirm it passes**

Run: `CI=true yarn test plugins/sreportal/src/components/LinksPage.test.tsx --watchAll=false`

Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add plugins/sreportal/src/components/LinksPage.tsx \
  plugins/sreportal/src/components/LinksPage.test.tsx \
  plugins/sreportal/src/styles.css
git commit -m "feat: show DNS links as one dense table"
```

---

### Task 4: Alerts table

**Files:**

- Modify: `plugins/sreportal/src/components/AlertsPage.tsx`
- Modify: `plugins/sreportal/src/components/AlertsPage.test.tsx`

**Interfaces:**

- Consumes: `PageHeader`, `RefreshBar`
- Produces: one table per Alertmanager, accessible name `Alerts for <resource.name>`, columns `Alert`, `State`, `Labels`, `Summary`

- [ ] **Step 1: Write the failing tests**

Replace `getAllByRole('article')` with table queries.

```ts
test('lists the Alertmanager resource and its active alert', async () => {
  api.listAlerts.mockResolvedValue([makeResource()]);
  render();
  const table = await screen.findByRole('table', {
    name: 'Alerts for main-alertmanager',
  });
  expect(within(table).getByText('HighErrorRate')).toBeInTheDocument();
  expect(within(table).getByText('active')).toBeInTheDocument();
  expect(within(table).getByText('Error rate above 5%')).toBeInTheDocument();
  expect(within(table).getByText('severity=critical')).toBeInTheDocument();
});
```

Update the duplicate-fingerprint test to read the second row from the same table. Keep the fingerprint fallback, not-ready marker, empty states, filters, refresh, and error tests. An Alertmanager with no alerts still shows `No alerts`.

- [ ] **Step 2: Run the test and confirm it fails**

Run: `CI=true yarn test plugins/sreportal/src/components/AlertsPage.test.tsx --watchAll=false`

Expected: FAIL because alerts still render as cards with role `article`.

- [ ] **Step 3: Replace alert cards with a dense table**

Keep one section per Alertmanager, the resource name, and the `Not ready` badge. Replace `AlertItem` cards with table rows. Alert name falls back to the fingerprint. Labels stay `key=value` joined by `·`. Keep search and state filters.

- [ ] **Step 4: Run the test and confirm it passes**

Run: `CI=true yarn test plugins/sreportal/src/components/AlertsPage.test.tsx --watchAll=false`

Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add plugins/sreportal/src/components/AlertsPage.tsx \
  plugins/sreportal/src/components/AlertsPage.test.tsx
git commit -m "feat: show alerts as dense tables"
```

---

### Task 5: Status rows

**Files:**

- Modify: `plugins/sreportal/src/components/StatusPage.tsx`
- Modify: `plugins/sreportal/src/components/StatusPage.test.tsx`

**Interfaces:**

- Consumes: `PageHeader`
- Produces: three tables named `Components`, `Incidents`, and `Maintenances`

- [ ] **Step 1: Write the failing tests**

After the existing component fixture loads:

```ts
const components = await screen.findByRole('table', { name: 'Components' });
expect(within(components).getByText('API Gateway')).toBeInTheDocument();
expect(within(components).getByText('degraded')).toBeInTheDocument();
```

Do the same for incidents (`Elevated latency`, `major`, `investigating`) and maintenances (`Database upgrade`, `upcoming`). Keep group headings, `partial outage`, ungrouped fallback, independent section errors, empty copies, refresh, and the existing error tests.

- [ ] **Step 2: Run the test and confirm it fails**

Run: `CI=true yarn test plugins/sreportal/src/components/StatusPage.test.tsx --watchAll=false`

Expected: FAIL because the tables are missing.

- [ ] **Step 3: Replace status cards with dense tables**

Components columns: `Name`, `Status`, `Description`. Keep grouping, with `Ungrouped` last. Incidents columns: `Title`, `Severity`, `Phase`, `Details`. Maintenances columns: `Title`, `Phase`, `Details`. Details keep the current component list, timestamps, and latest incident message. Keep the three independent loads.

- [ ] **Step 4: Run the test and confirm it passes**

Run: `CI=true yarn test plugins/sreportal/src/components/StatusPage.test.tsx --watchAll=false`

Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add plugins/sreportal/src/components/StatusPage.tsx \
  plugins/sreportal/src/components/StatusPage.test.tsx
git commit -m "feat: show status as dense tables"
```

---

### Task 6: Releases and images tables

**Files:**

- Modify: `plugins/sreportal/src/components/ReleasesPage.tsx`
- Modify: `plugins/sreportal/src/components/ReleasesPage.test.tsx`
- Modify: `plugins/sreportal/src/components/ImagesPage.tsx`
- Modify: `plugins/sreportal/src/components/ImagesPage.test.tsx`

**Interfaces:**

- Consumes: `PageHeader`, `RefreshBar`
- Produces: releases table `Releases`, images table per registry named `Images for <registry>`

- [ ] **Step 1: Write the failing tests**

Releases: replace `getAllByRole('article')` with `getByRole('table', { name: 'Releases' })` and assert the entry version, type, message, and author inside that table. Keep day picker, TTL text, empty states, refresh, and error tests.

Images: keep the registry region assertions, and add:

```ts
const ghcr = screen.getByRole('region', { name: 'Registry ghcr.io' });
expect(
  within(ghcr).getByRole('table', { name: 'Images for ghcr.io' }),
).toBeInTheDocument();
expect(
  within(ghcr).getByText('golgoth31/sreportal:1.43.0'),
).toBeInTheDocument();
```

Keep search, tag type, upgrade, mutation, workload, empty, refresh, and error tests.

- [ ] **Step 2: Run the tests and confirm they fail**

Run:

```bash
CI=true yarn test plugins/sreportal/src/components/ReleasesPage.test.tsx plugins/sreportal/src/components/ImagesPage.test.tsx --watchAll=false
```

Expected: FAIL because both pages still render cards.

- [ ] **Step 3: Replace the cards**

Releases columns: `Version`, `Type`, `Origin`, `Author`, `Date`, `Message`. Keep the release link when `safeLink(entry.link)` returns a URL. Keep `entryKey`.

Images columns: `Image`, `Tag type`, `Change`, `Details`. The image cell is `` `${repository}:${tag}` `` with class `sreportal-mono`. Details keep upgrade text, mutation text, lookup error, and workload lines. Keep registry grouping and the `Unknown registry` label.

- [ ] **Step 4: Run the tests and confirm they pass**

Run the same command as Step 2. Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add plugins/sreportal/src/components/ReleasesPage.tsx \
  plugins/sreportal/src/components/ReleasesPage.test.tsx \
  plugins/sreportal/src/components/ImagesPage.tsx \
  plugins/sreportal/src/components/ImagesPage.test.tsx
git commit -m "feat: show releases and images as dense tables"
```

---

### Task 7: Scalers table and network density

**Files:**

- Modify: `plugins/sreportal/src/components/ScalersPage.tsx`
- Modify: `plugins/sreportal/src/components/ScalersPage.test.tsx`
- Modify: `plugins/sreportal/src/components/NetworkFlowsPage.tsx`
- Modify: `plugins/sreportal/src/components/NetworkFlowsPage.test.tsx`
- Modify: `plugins/sreportal/src/styles.css`

**Interfaces:**

- Consumes: `PageHeader`, `RefreshBar`
- Produces: scalers table named `Scalers`. Network keeps its existing `@backstage/ui` `Table` and gains class `sreportal-table` on a wrapping element.

- [ ] **Step 1: Write the failing tests**

Scalers: replace `getByRole('article')` with `getByRole('table', { name: 'Scalers' })`. Assert name, kind, readiness, and next change inside that table. Keep filters, failing-only, sync error, empty, refresh, and error tests. The current test that expects three `article` roles must expect three scaler rows instead.

Network: keep the existing edge assertions, and add, after the edge row is visible:

```ts
expect(document.querySelector('.sreportal-table')).toBeInTheDocument();
```

- [ ] **Step 2: Run the tests and confirm they fail**

Run:

```bash
CI=true yarn test plugins/sreportal/src/components/ScalersPage.test.tsx plugins/sreportal/src/components/NetworkFlowsPage.test.tsx --watchAll=false
```

Expected: FAIL because scalers still render as cards and the network table has no `.sreportal-table` wrapper.

- [ ] **Step 3: Restyle scalers and network**

Scalers columns: `Name`, `Kind`, `Period`, `Ready`, `Next change`. Keep the existing badges for failing, dry run, and stale, the failed count, and the schedule error. Keep search, kind, and failing-only filters. Keep `scalerKey`.

Network keeps `Table`, `edgeColumns`, search, and empty copy `No network flows`. Wrap the table in `<div className="sreportal-table">` so the shared density CSS applies.

- [ ] **Step 4: Run the tests and confirm they pass**

Run the same command as Step 2. Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add plugins/sreportal/src/components/ScalersPage.tsx \
  plugins/sreportal/src/components/ScalersPage.test.tsx \
  plugins/sreportal/src/components/NetworkFlowsPage.tsx \
  plugins/sreportal/src/components/NetworkFlowsPage.test.tsx \
  plugins/sreportal/src/styles.css
git commit -m "feat: show scalers as a dense table"
```

---

### Task 8: Verify the plugin repository

**Files:**

- Modify: none, unless a check fails

**Interfaces:**

- Consumes: Tasks 1 through 7
- Produces: a green plugin checkout

- [ ] **Step 1: Run the full checks**

```bash
export PATH="$HOME/.cache/corepack-shims:$HOME/.cache/corepack-prefix/bin:/opt/homebrew/bin:$PATH"
cd /Users/david/orca/workspaces/sreportal/backstage-plugin-sreportal
yarn tsc
CI=true yarn test --watchAll=false
yarn lint:all
yarn prettier:check
```

Expected: `tsc` exits 0, the test suite passes, lint passes. If `prettier:check` fails only on files this plan did not touch, leave those files unchanged and report them. Format any file this plan created or edited.

- [ ] **Step 2: Confirm the operator repository is unchanged**

```bash
git -C /Users/david/orca/workspaces/sreportal/backstage status --short
```

Expected: the only entry remains the untracked operator spec `docs/superpowers/specs/2026-12-24-backstage-plugin-sreportal-design.md`.

- [ ] **Step 3: Commit only if Step 1 required a formatting fix**

```bash
git commit -m "chore: format the plugin layout restyle"
```

Skip this commit when the working tree is already clean.
