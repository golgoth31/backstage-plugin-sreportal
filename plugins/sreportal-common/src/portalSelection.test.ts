import { selectDefaultPortal } from './portalSelection';
import type { Portal } from './types';

describe('selectDefaultPortal', () => {
  test('prefers main', () => {
    const portals = [
      { name: 'loc-1', ready: true, main: false },
      { name: 'main', ready: true, main: true },
    ] as Portal[];
    expect(selectDefaultPortal(portals)?.name).toBe('main');
  });

  test('prefers main even when it is not ready', () => {
    const portals = [
      { name: 'loc-1', ready: true, main: false },
      { name: 'main', ready: false, main: true },
    ] as Portal[];
    expect(selectDefaultPortal(portals)?.name).toBe('main');
  });

  test('falls back to the first ready portal when there is no main', () => {
    const portals = [
      { name: 'loc-1', ready: false, main: false },
      { name: 'loc-2', ready: true, main: false },
      { name: 'loc-3', ready: true, main: false },
    ] as Portal[];
    expect(selectDefaultPortal(portals)?.name).toBe('loc-2');
  });

  test('falls back to the first portal when none is main or ready', () => {
    const portals = [
      { name: 'loc-1', ready: false, main: false },
      { name: 'loc-2', ready: false, main: false },
    ] as Portal[];
    expect(selectDefaultPortal(portals)?.name).toBe('loc-1');
  });

  test('returns undefined for an empty list', () => {
    expect(selectDefaultPortal([])).toBeUndefined();
  });
});
