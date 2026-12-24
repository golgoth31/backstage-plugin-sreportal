import { useCallback } from 'react';
import { act, renderHook, waitFor } from '@testing-library/react';
import { useLoad } from './useLoad';

function deferred<T>() {
  let resolve: (value: T) => void = () => {};
  let reject: (error: Error) => void = () => {};
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

describe('useLoad', () => {
  test('loads on mount and records the refresh time', async () => {
    const fetcher = jest.fn().mockResolvedValue('one');
    const { result } = renderHook(() => useLoad(fetcher));
    expect(result.current.data).toBeUndefined();
    expect(result.current.refreshedAt).toBeUndefined();
    await waitFor(() => expect(result.current.data).toBe('one'));
    expect(result.current.error).toBeUndefined();
    expect(result.current.refreshedAt).toBeInstanceOf(Date);
    expect(fetcher).toHaveBeenCalledTimes(1);
  });

  test('refresh loads again', async () => {
    const fetcher = jest.fn().mockResolvedValue('one');
    const { result } = renderHook(() => useLoad(fetcher));
    await waitFor(() => expect(result.current.data).toBe('one'));

    fetcher.mockResolvedValue('two');
    await act(() => result.current.refresh());
    expect(result.current.data).toBe('two');
    expect(fetcher).toHaveBeenCalledTimes(2);
  });

  test('loads again when the fetcher changes', async () => {
    const api = jest.fn((id: string) => Promise.resolve(`data ${id}`));
    const { result, rerender } = renderHook(
      ({ id }) => useLoad(useCallback(() => api(id), [id])),
      { initialProps: { id: 'a' } },
    );
    await waitFor(() => expect(result.current.data).toBe('data a'));

    rerender({ id: 'b' });
    await waitFor(() => expect(result.current.data).toBe('data b'));
    expect(api).toHaveBeenCalledTimes(2);
  });

  test('a failed refresh keeps the data and reports the error', async () => {
    const fetcher = jest.fn().mockResolvedValue('one');
    const { result } = renderHook(() => useLoad(fetcher));
    await waitFor(() => expect(result.current.data).toBe('one'));
    const refreshedAt = result.current.refreshedAt;

    fetcher.mockRejectedValue(new Error('SRE Portal is unavailable'));
    await act(() => result.current.refresh());
    expect(result.current.data).toBe('one');
    expect(result.current.error?.message).toBe('SRE Portal is unavailable');
    expect(result.current.refreshedAt).toBe(refreshedAt);

    fetcher.mockResolvedValue('two');
    await act(() => result.current.refresh());
    expect(result.current.data).toBe('two');
    expect(result.current.error).toBeUndefined();
  });

  test('wraps a thrown non-Error value', async () => {
    const fetcher = jest.fn().mockRejectedValue('boom');
    const { result } = renderHook(() => useLoad(fetcher));
    await waitFor(() => expect(result.current.error?.message).toBe('boom'));
  });

  test('drops a response that a newer request has replaced', async () => {
    const slow = deferred<string>();
    const fetcher = jest.fn().mockReturnValueOnce(slow.promise);
    const { result } = renderHook(() => useLoad(fetcher));

    fetcher.mockResolvedValue('fresh');
    await act(() => result.current.refresh());
    expect(result.current.data).toBe('fresh');

    await act(async () => {
      slow.resolve('stale');
      await slow.promise;
    });
    expect(result.current.data).toBe('fresh');
  });

  test('drops an error that a newer request has replaced', async () => {
    const slow = deferred<string>();
    const fetcher = jest.fn().mockReturnValueOnce(slow.promise);
    const { result } = renderHook(() => useLoad(fetcher));

    fetcher.mockResolvedValue('fresh');
    await act(() => result.current.refresh());

    await act(async () => {
      slow.reject(new Error('late failure'));
      await slow.promise.catch(() => {});
    });
    expect(result.current.error).toBeUndefined();
    expect(result.current.data).toBe('fresh');
  });

  test('drops a response that arrives after unmount', async () => {
    const slow = deferred<string>();
    const fetcher = jest.fn().mockReturnValue(slow.promise);
    const errors = jest.spyOn(console, 'error').mockImplementation(() => {});
    const { result, unmount } = renderHook(() => useLoad(fetcher));
    unmount();
    await act(async () => {
      slow.resolve('late');
      await slow.promise;
    });
    expect(result.current.data).toBeUndefined();
    expect(errors).not.toHaveBeenCalled();
    errors.mockRestore();
  });

  test('polls every 30 seconds', async () => {
    jest.useFakeTimers();
    try {
      const fetcher = jest.fn().mockResolvedValue('one');
      renderHook(() => useLoad(fetcher));
      expect(fetcher).toHaveBeenCalledTimes(1);
      await act(async () => {
        jest.advanceTimersByTime(30000);
      });
      expect(fetcher).toHaveBeenCalledTimes(2);
    } finally {
      jest.useRealTimers();
    }
  });
});
