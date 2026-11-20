import { useCallback, useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';

/**
 * Filters kept in the URL → shareable links and a working back button.
 * Values equal to their default are left out of the URL.
 *
 *   const [filters, setFilters] = useUrlFilters({ q: '', status: '', page: '1' });
 *   setFilters({ status: 'open' })               // resets page to 1
 *   setFilters({ page: 3 }, { resetPage: false })
 */
export function useUrlFilters(defaults) {
  const [params, setParams] = useSearchParams();
  const key = params.toString();
  const filters = useMemo(
    () => Object.fromEntries(Object.entries(defaults).map(([k, d]) => [k, params.get(k) ?? d])),
    [key] // eslint-disable-line react-hooks/exhaustive-deps
  );
  const setFilters = useCallback(
    (patch, { resetPage = true } = {}) => {
      setParams(
        (prev) => {
          const next = new URLSearchParams(prev);
          Object.entries({ ...(resetPage && 'page' in defaults && { page: '1' }), ...patch }).forEach(([k, v]) => {
            if (v === '' || v === undefined || v === null || String(v) === String(defaults[k] ?? '')) next.delete(k);
            else next.set(k, String(v));
          });
          return next;
        },
        { replace: true }
      );
    },
    [setParams] // eslint-disable-line react-hooks/exhaustive-deps
  );
  return [filters, setFilters];
}
