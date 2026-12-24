import type { HealthStatus } from './index';

describe('HealthStatus', () => {
  test('accepts the health route contract', () => {
    const healthy: HealthStatus = { plugin: 'ok', sreportal: 'ok' };
    const unavailable: HealthStatus = {
      plugin: 'ok',
      sreportal: 'unavailable',
    };

    expect(healthy).toEqual({ plugin: 'ok', sreportal: 'ok' });
    expect(unavailable).toEqual({ plugin: 'ok', sreportal: 'unavailable' });
  });

  test('rejects shapes outside the contract at compile time', () => {
    // @ts-expect-error the plugin status is always 'ok'
    const badPlugin: HealthStatus = { plugin: 'degraded', sreportal: 'ok' };
    // @ts-expect-error sreportal is 'ok' or 'unavailable'
    const badUpstream: HealthStatus = { plugin: 'ok', sreportal: 'degraded' };
    // @ts-expect-error the old status/error shape is gone
    const oldShape: HealthStatus = { status: 'ok' };

    expect([badPlugin, badUpstream, oldShape]).toHaveLength(3);
  });
});
