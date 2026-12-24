import { useCallback, useEffect, useRef, useState } from 'react';
import { useApi } from '@backstage/frontend-plugin-api';
import type { Portal } from '@sreportal/plugin-sreportal-common';
import { sreportalApiRef } from '../api';
import { POLL_INTERVAL_MS, usePoll } from './usePoll';

type PortalsState = {
  portals: Portal[];
  loading: boolean;
  error?: Error;
};

/**
 * Loads the portal list and refreshes it every 30 seconds. A failed refresh
 * keeps the last portals and reports the error.
 */
export function usePortals(): PortalsState {
  const api = useApi(sreportalApiRef);
  const [state, setState] = useState<PortalsState>({
    portals: [],
    loading: true,
  });
  const mounted = useRef(true);

  const load = useCallback(async () => {
    try {
      const portals = await api.listPortals();
      if (mounted.current) {
        setState({ portals, loading: false });
      }
    } catch (e) {
      if (mounted.current) {
        const error = e instanceof Error ? e : new Error(String(e));
        setState(previous => ({
          portals: previous.portals,
          loading: false,
          error,
        }));
      }
    }
  }, [api]);

  useEffect(() => {
    mounted.current = true;
    load();
    return () => {
      mounted.current = false;
    };
  }, [load]);

  usePoll(load, POLL_INTERVAL_MS);

  return state;
}
