import { useCallback, useEffect, useRef, useState } from 'react';
import { usePoll } from './usePoll';

/** What `useLoad` returns. */
export type LoadState<T> = {
  /** The last successfully loaded value, `undefined` until the first load. */
  data: T | undefined;
  /** The error of the last request, cleared by the next successful one. */
  error: Error | undefined;
  /** When `data` was last loaded successfully. */
  refreshedAt: Date | undefined;
  /** Loads again now. It never rejects, a failure ends up in `error`. */
  refresh: () => Promise<void>;
};

/**
 * Loads `fetcher` on mount, every 30 seconds (see `usePoll`) and on `refresh`.
 * A new `fetcher` identity, for example after a filter change, loads again,
 * so callers memoize it with `useCallback`.
 *
 * Only the latest request counts: an older response that arrives late is
 * dropped, and so is any response after unmount. A failed request keeps the
 * last `data` and sets `error`. Pages key their content by portal so that a
 * portal switch resets the state.
 */
export function useLoad<T>(fetcher: () => Promise<T>): LoadState<T> {
  const [data, setData] = useState<T | undefined>();
  const [error, setError] = useState<Error | undefined>();
  const [refreshedAt, setRefreshedAt] = useState<Date | undefined>();
  const mounted = useRef(true);
  const latestRequest = useRef(0);

  const refresh = useCallback(async () => {
    const request = ++latestRequest.current;
    try {
      const result = await fetcher();
      if (mounted.current && request === latestRequest.current) {
        setData(result);
        setError(undefined);
        setRefreshedAt(new Date());
      }
    } catch (e) {
      if (mounted.current && request === latestRequest.current) {
        setError(e instanceof Error ? e : new Error(String(e)));
      }
    }
  }, [fetcher]);

  useEffect(() => {
    mounted.current = true;
    refresh();
    return () => {
      mounted.current = false;
    };
  }, [refresh]);

  usePoll(refresh);

  return { data, error, refreshedAt, refresh };
}
