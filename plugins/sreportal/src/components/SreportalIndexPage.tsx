import { Progress } from '@backstage/frontend-plugin-api';
import { Alert } from '@backstage/ui';
import { Navigate } from 'react-router-dom';
import { selectDefaultPortal } from '@sreportal/plugin-sreportal-common';
import { usePortals } from '../hooks/usePortals';
import { portalPath } from '../routes';
import { ErrorNotice } from './ErrorNotice';
import { PageShell } from './PageShell';

/**
 * `/sreportal`: redirects to the DNS page of the default portal, or explains
 * why there is nothing to show.
 */
export function SreportalIndexPage() {
  const { portals, loading, error } = usePortals();

  if (loading) {
    return (
      <PageShell>
        <Progress />
      </PageShell>
    );
  }
  const portal = selectDefaultPortal(portals);
  if (!portal) {
    return (
      <PageShell>
        {error ? (
          <ErrorNotice error={error} />
        ) : (
          <Alert status="info" title="No portals available" />
        )}
      </PageShell>
    );
  }
  return (
    <PageShell>
      <Navigate to={portalPath(portal.name)} replace />
    </PageShell>
  );
}
