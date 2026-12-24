import type { ReactElement } from 'react';
import { ReactRouterV6PageRouter } from '@backstage/frontend-adapter-react-router-v6';
import { Alert } from '@backstage/ui';
import { Navigate, Route, Routes } from 'react-router-dom';
import '../styles.css';
import { DEFAULT_SECTION, PORTAL_SECTIONS } from '../routes';
import { AlertsPage } from './AlertsPage';
import { FeatureGate } from './FeatureGate';
import { ImagesPage } from './ImagesPage';
import { LinksPage } from './LinksPage';
import { NetworkFlowsPage } from './NetworkFlowsPage';
import { PageShell } from './PageShell';
import { PlaceholderPage } from './PlaceholderPage';
import { PortalLayout } from './PortalLayout';
import { ReleasesPage } from './ReleasesPage';
import { ScalersPage } from './ScalersPage';
import { SreportalIndexPage } from './SreportalIndexPage';
import { StatusPage } from './StatusPage';

/**
 * Section pages by `PORTAL_SECTIONS` path. A section without an entry shows a
 * placeholder, the page tasks register their pages here.
 */
const SECTION_PAGES: Partial<Record<string, ReactElement>> = {
  links: <LinksPage />,
  alerts: <AlertsPage />,
  status: <StatusPage />,
  releases: <ReleasesPage />,
  images: <ImagesPage />,
  netpol: <NetworkFlowsPage />,
  scalers: <ScalersPage />,
};

/** Routes of the plugin page, relative to `/sreportal`. */
export function SreportalRoutes() {
  return (
    <ReactRouterV6PageRouter>
      <PageShell>
        <Routes>
          <Route index element={<SreportalIndexPage />} />
          <Route path=":portalName" element={<PortalLayout />}>
            <Route index element={<Navigate to={DEFAULT_SECTION} replace />} />
            {PORTAL_SECTIONS.map(section => (
              <Route
                key={section.path}
                path={section.path}
                element={
                  <FeatureGate section={section}>
                    {SECTION_PAGES[section.path] ?? (
                      <PlaceholderPage title={section.label} />
                    )}
                  </FeatureGate>
                }
              />
            ))}
            <Route
              path="*"
              element={<Alert status="warning" title="Page not found" />}
            />
          </Route>
        </Routes>
      </PageShell>
    </ReactRouterV6PageRouter>
  );
}
