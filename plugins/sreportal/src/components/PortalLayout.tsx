import { Progress } from '@backstage/frontend-plugin-api';
import { Alert, Badge, ButtonLink, Flex } from '@backstage/ui';
import { Outlet, useLocation, useParams } from 'react-router-dom';
import { isFeatureEnabled } from '@sreportal/plugin-sreportal-common';
import { usePortals } from '../hooks/usePortals';
import { BASE_PATH, PORTAL_SECTIONS, portalPath } from '../routes';
import { ErrorNotice } from './ErrorNotice';
import { PageShell } from './PageShell';
import { PortalPicker } from './PortalPicker';

/** The section segment of `/sreportal/<portal>/<section>`, empty when absent. */
function currentSection(pathname: string): string {
  const rest = pathname.startsWith(BASE_PATH)
    ? pathname.slice(BASE_PATH.length)
    : pathname;
  return rest.split('/').filter(Boolean)[1] ?? '';
}

/**
 * Shell of the `/sreportal/:portalName/*` routes: portal picker, status
 * markers, remote sync error, and one nav link per enabled feature. The
 * section page is rendered through the router outlet.
 */
export function PortalLayout() {
  const { portalName = '' } = useParams();
  const { pathname } = useLocation();
  const { portals, loading, error } = usePortals();

  if (loading) {
    return (
      <PageShell>
        <Progress />
      </PageShell>
    );
  }
  const portal = portals.find(p => p.name === portalName);
  if (!portal) {
    return (
      <PageShell>
        {error ? (
          <ErrorNotice error={error} />
        ) : (
          <Alert status="warning" title={`Portal "${portalName}" not found`} />
        )}
      </PageShell>
    );
  }

  const section = currentSection(pathname);
  const sections = PORTAL_SECTIONS.filter(s =>
    isFeatureEnabled(portal.features, s.feature),
  );
  const syncError = portal.remoteSync?.lastSyncError;

  return (
    <PageShell>
      <Flex direction="column" gap="4">
        {error && <ErrorNotice error={error} />}
        <Flex align="end" gap="3">
          <PortalPicker
            portals={portals}
            selected={portal.name}
            section={section}
          />
          {portal.remote && <Badge>Remote</Badge>}
          {!portal.ready && <Badge>Not ready</Badge>}
        </Flex>
        {syncError && (
          <Alert
            status="warning"
            title="Remote sync error"
            description={syncError}
          />
        )}
        <nav aria-label="SRE Portal sections">
          <Flex gap="2">
            {sections.map(s => (
              <ButtonLink
                key={s.path}
                href={portalPath(portal.name, s.path)}
                variant={s.path === section ? 'primary' : 'tertiary'}
                aria-current={s.path === section ? 'page' : undefined}
              >
                {s.label}
              </ButtonLink>
            ))}
          </Flex>
        </nav>
        <Outlet context={{ portal }} />
      </Flex>
    </PageShell>
  );
}
