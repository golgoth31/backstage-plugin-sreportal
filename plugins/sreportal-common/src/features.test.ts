import { isFeatureEnabled } from './features';
import type { PortalFeatures } from './types';

describe('isFeatureEnabled', () => {
  test('missing features default to enabled', () => {
    expect(isFeatureEnabled(undefined, 'dns')).toBe(true);
  });

  test('explicit false disables a feature', () => {
    expect(isFeatureEnabled({ dns: false } as PortalFeatures, 'dns')).toBe(
      false,
    );
  });

  test('explicit true enables a feature', () => {
    expect(isFeatureEnabled({ dns: true } as PortalFeatures, 'dns')).toBe(true);
  });

  test('a missing key defaults to enabled', () => {
    expect(isFeatureEnabled({ dns: false } as PortalFeatures, 'alerts')).toBe(
      true,
    );
  });

  test('explicit false disables cloudScaler', () => {
    expect(
      isFeatureEnabled({ cloudScaler: false } as PortalFeatures, 'cloudScaler'),
    ).toBe(false);
  });
});
