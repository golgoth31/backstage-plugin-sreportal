import {
  coreServices,
  createBackendPlugin,
} from '@backstage/backend-plugin-api';
import { readSreportalConfig } from './config';
import { createRouter } from './router';

/**
 * sreportalPlugin backend plugin
 *
 * @public
 */
export const sreportalPlugin = createBackendPlugin({
  pluginId: 'sreportal',
  register(env) {
    env.registerInit({
      deps: {
        config: coreServices.rootConfig,
        httpRouter: coreServices.httpRouter,
      },
      async init({ config, httpRouter }) {
        const sreportalConfig = readSreportalConfig(config);

        httpRouter.use(await createRouter({ config: sreportalConfig }));
        httpRouter.addAuthPolicy({ path: '/health', allow: 'unauthenticated' });
      },
    });
  },
});
