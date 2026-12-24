import type { Config } from '@backstage/config';

/**
 * Backend configuration for the SRE Portal connection.
 *
 * @public
 */
export type SreportalConfig = {
  baseUrl: string;
  token?: string;
  apiKey?: string;
};

/**
 * Reads `sreportal.*` from the app config. Throws when `sreportal.baseUrl`
 * is missing. Trailing slashes on `baseUrl` are stripped.
 *
 * @public
 */
export function readSreportalConfig(config: Config): SreportalConfig {
  const baseUrl = config.getOptionalString('sreportal.baseUrl')?.trim();
  if (!baseUrl) {
    throw new Error(
      'Missing required config value at sreportal.baseUrl for the SRE Portal plugin',
    );
  }
  return {
    baseUrl: baseUrl.replace(/\/+$/, ''),
    token: config.getOptionalString('sreportal.token'),
    apiKey: config.getOptionalString('sreportal.apiKey'),
  };
}
