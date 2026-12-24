import { createRouteRef } from '@backstage/frontend-plugin-api';
import type { PortalFeatures } from '@sreportal/plugin-sreportal-common';

/** Route ref of the SRE Portal plugin page. */
export const rootRouteRef = createRouteRef();

/** Mount path of the plugin page. */
export const BASE_PATH = '/sreportal';

/** A portal section: one tab of the portal layout, gated by a portal feature. */
export type PortalSection = {
  /** Last URL segment, `/sreportal/:portalName/<path>`. */
  path: string;
  /** Navigation label. */
  label: string;
  /** The portal feature that must be enabled for the section to show. */
  feature: keyof PortalFeatures;
};

/** The portal sections in navigation order. */
export const PORTAL_SECTIONS: readonly PortalSection[] = [
  { path: 'links', label: 'DNS', feature: 'dns' },
  { path: 'alerts', label: 'Alerts', feature: 'alerts' },
  { path: 'status', label: 'Status', feature: 'statusPage' },
  { path: 'releases', label: 'Releases', feature: 'releases' },
  { path: 'images', label: 'Images', feature: 'imageInventory' },
  { path: 'netpol', label: 'Network', feature: 'networkPolicy' },
  { path: 'scalers', label: 'Scalers', feature: 'cloudScaler' },
];

/** The section shown when a portal is opened without a section. */
export const DEFAULT_SECTION = 'links';

/** Builds `/sreportal/<portal>/<section>`. */
export function portalPath(
  portalName: string,
  section: string = DEFAULT_SECTION,
): string {
  return `${BASE_PATH}/${encodeURIComponent(portalName)}/${section}`;
}
