import { renderHook } from '@testing-library/react';
import { usePoll } from './usePoll';

function setHidden(hidden: boolean) {
  Object.defineProperty(document, 'hidden', {
    configurable: true,
    get: () => hidden,
  });
}

describe('usePoll', () => {
  beforeEach(() => {
    jest.useFakeTimers();
    setHidden(false);
  });

  afterEach(() => {
    jest.useRealTimers();
    setHidden(false);
  });

  test('calls the callback every interval, not on mount', () => {
    const callback = jest.fn();
    renderHook(() => usePoll(callback, 30000));
    expect(callback).not.toHaveBeenCalled();
    jest.advanceTimersByTime(30000);
    expect(callback).toHaveBeenCalledTimes(1);
    jest.advanceTimersByTime(60000);
    expect(callback).toHaveBeenCalledTimes(3);
  });

  test('skips ticks while the document is hidden', () => {
    const callback = jest.fn();
    renderHook(() => usePoll(callback, 30000));
    setHidden(true);
    jest.advanceTimersByTime(90000);
    expect(callback).not.toHaveBeenCalled();
    setHidden(false);
    jest.advanceTimersByTime(30000);
    expect(callback).toHaveBeenCalledTimes(1);
  });

  test('uses the latest callback', () => {
    const first = jest.fn();
    const second = jest.fn();
    const { rerender } = renderHook(({ cb }) => usePoll(cb, 30000), {
      initialProps: { cb: first },
    });
    rerender({ cb: second });
    jest.advanceTimersByTime(30000);
    expect(first).not.toHaveBeenCalled();
    expect(second).toHaveBeenCalledTimes(1);
  });

  test('stops polling on unmount', () => {
    const callback = jest.fn();
    const { unmount } = renderHook(() => usePoll(callback, 30000));
    unmount();
    jest.advanceTimersByTime(90000);
    expect(callback).not.toHaveBeenCalled();
  });

  test('ignores a rejected callback', async () => {
    const callback = jest.fn().mockRejectedValue(new Error('boom'));
    renderHook(() => usePoll(callback, 30000));
    jest.advanceTimersByTime(30000);
    await Promise.resolve();
    expect(callback).toHaveBeenCalledTimes(1);
  });
});
