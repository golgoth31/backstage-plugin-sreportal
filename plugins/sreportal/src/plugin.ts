import { createElement } from 'react';
import {
  ApiBlueprint,
  createFrontendPlugin,
  discoveryApiRef,
  fetchApiRef,
  PageBlueprint,
} from '@backstage/frontend-plugin-api';
import { RiBroadcastLine } from '@remixicon/react';
import { DefaultSreportalApi, sreportalApiRef } from './api';
import { BASE_PATH, rootRouteRef } from './routes';

const sreportalApi = ApiBlueprint.make({
  params: defineParams =>
    defineParams({
      api: sreportalApiRef,
      deps: { discoveryApi: discoveryApiRef, fetchApi: fetchApiRef },
      factory: ({ discoveryApi, fetchApi }) =>
        new DefaultSreportalApi({ discoveryApi, fetchApi }),
    }),
});

const sreportalPage = PageBlueprint.make({
  params: {
    path: BASE_PATH,
    title: 'SRE Portal',
    icon: createElement(RiBroadcastLine),
    routeRef: rootRouteRef,
    loader: () =>
      import('./components/SreportalRoutes').then(m =>
        createElement(m.SreportalRoutes),
      ),
  },
});

/** The SRE Portal frontend plugin. @public */
export const sreportalPlugin = createFrontendPlugin({
  pluginId: 'sreportal',
  title: 'SRE Portal',
  info: { packageJson: () => import('../package.json') },
  extensions: [sreportalApi, sreportalPage],
  routes: {
    root: rootRouteRef,
  },
});
