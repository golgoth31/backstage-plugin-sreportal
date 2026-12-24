import type { PortalFeatures } from './types';

/**
 * Whether a portal feature is enabled. Missing features, or a missing key,
 * default to `true`, matching SRE Portal. Only an explicit `false` disables.
 *
 * @public
 */
export function isFeatureEnabled(
  features: PortalFeatures | undefined,
  feature: keyof PortalFeatures,
): boolean {
  return features?.[feature] !== false;
}
