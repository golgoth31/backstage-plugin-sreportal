import type { ReactElement } from 'react';
import { ReactRouterV6PageRouter } from '@backstage/frontend-adapter-react-router-v6';
import { Alert } from '@backstage/ui';
import { Navigate, Route, Routes } from 'react-router-dom';
import { DEFAULT_SECTION, PORTAL_SECTIONS } from '../routes';
import { FeatureGate } from './FeatureGate';
import { LinksPage } from './LinksPage';
import { PlaceholderPage } from './PlaceholderPage';
import { PortalLayout } from './PortalLayout';
import { SreportalIndexPage } from './SreportalIndexPage';

/**
 * Section pages by `PORTAL_SECTIONS` path. A section without an entry shows a
 * placeholder, the page tasks register their pages here.
 */
const SECTION_PAGES: Partial<Record<string, ReactElement>> = {
  links: <LinksPage />,
};

/** Routes of the plugin page, relative to `/sreportal`. */
export function SreportalRoutes() {
  return (
    <ReactRouterV6PageRouter>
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
    </ReactRouterV6PageRouter>
  );
}
