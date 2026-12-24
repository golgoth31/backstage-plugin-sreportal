import { useOutletContext } from 'react-router-dom';
import type { Portal } from '@sreportal/plugin-sreportal-common';

/** What `PortalLayout` shares with the section pages it renders. */
export type PortalContext = { portal: Portal };

/** The portal selected by the URL, for use inside `PortalLayout` routes. */
export function usePortalContext(): PortalContext {
  return useOutletContext<PortalContext>();
}
