import type { ReactNode } from 'react';
import { Alert } from '@backstage/ui';
import { isFeatureEnabled } from '@sreportal/plugin-sreportal-common';
import { usePortalContext } from '../hooks/usePortalContext';
import type { PortalSection } from '../routes';

/** Renders `children` only when the portal enables the section feature. */
export function FeatureGate(props: {
  section: PortalSection;
  children: ReactNode;
}) {
  const { section, children } = props;
  const { portal } = usePortalContext();

  if (!isFeatureEnabled(portal.features, section.feature)) {
    return (
      <Alert
        status="info"
        title={`${section.label} is disabled for this portal`}
      />
    );
  }
  return <>{children}</>;
}
