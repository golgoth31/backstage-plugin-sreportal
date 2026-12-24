import type { Portal } from './types';

/**
 * Picks the portal to show first: `main` if present, else the first ready
 * portal, else the first portal, else `undefined`.
 *
 * @public
 */
export function selectDefaultPortal(portals: Portal[]): Portal | undefined {
  return (
    portals.find(portal => portal.main) ??
    portals.find(portal => portal.ready) ??
    portals[0]
  );
}
