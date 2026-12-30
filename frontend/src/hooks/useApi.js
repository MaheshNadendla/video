import { useCallback, useEffect, useState } from 'react';
import api from '../api/axiosInstance';

const EMPTY = { path: null, data: null, error: null };

/**
 * Loads data from the API. Pass null to skip.
 * reload() refreshes in the background, mutate() changes the data locally.
 */
export default function useApi(path) {
  const [state, setState] = useState(EMPTY);
  const [version, setVersion] = useState(0);

  useEffect(() => {
    if (!path) return;
    const controller = new AbortController();
    api.get(path, { signal: controller.signal })
      .then(({ data }) => {
        if (!controller.signal.aborted) setState({ path, data, error: null });
      })
      .catch((error) => {
        if (controller.signal.aborted) return;
        setState((prev) => ({ path, data: prev.path === path ? prev.data : null, error }));
      });
    return () => controller.abort();
  }, [path, version]);

  const reload = useCallback(() => setVersion((v) => v + 1), []);
  const mutate = useCallback((change) => setState((prev) => ({ ...prev, data: change(prev.data) })), []);

  const current = Boolean(path) && state.path === path;
  return {
    data: current ? state.data : null,
    error: current ? state.error : null,
    loading: Boolean(path) && !current,
    reload,
    mutate
  };
}
