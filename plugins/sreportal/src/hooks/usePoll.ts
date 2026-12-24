import { useEffect, useRef } from 'react';

/** Default refresh interval of the SRE Portal pages. */
export const POLL_INTERVAL_MS = 30000;

/**
 * Calls `callback` every `intervalMs`, skipping the ticks that fall while the
 * page is hidden. It does not call `callback` on mount: callers load their
 * data first and use this hook to keep it fresh. The latest `callback` is
 * always used, so it needs no memoization. Callers must handle the errors of
 * `callback` themselves, a rejection is ignored here.
 */
export function usePoll(
  callback: () => void | Promise<void>,
  intervalMs: number = POLL_INTERVAL_MS,
): void {
  const latest = useRef(callback);
  useEffect(() => {
    latest.current = callback;
  }, [callback]);

  useEffect(() => {
    const id = setInterval(() => {
      if (document.hidden) {
        return;
      }
      Promise.resolve(latest.current()).catch(() => {});
    }, intervalMs);
    return () => clearInterval(id);
  }, [intervalMs]);
}
