import { useCallback, useEffect, useRef, useState } from 'react';
import { api, errorText, EVENTS, on, PAGE_SIZE } from '../lib/ipc';
import { EMPTY_COUNTS, type Counts, type FilterCategory, type HistoryEntry } from '../types/clipboard';

export type Status = 'loading' | 'ready' | 'error';

export function useHistory(filter: FilterCategory, query: string, onCaptured?: (id: number) => void) {
  const [entries, setEntries] = useState<HistoryEntry[]>([]);
  const [status, setStatus] = useState<Status>('loading');
  const [error, setError] = useState('');
  const [hasMore, setHasMore] = useState(false);
  const [counts, setCounts] = useState<Counts>(EMPTY_COUNTS);
  const entriesRef = useRef<HistoryEntry[]>([]);
  const request = useRef(0);
  const loadingMore = useRef(false);
  const captured = useRef(onCaptured);
  captured.current = onCaptured;
  entriesRef.current = entries;

  const refreshCounts = useCallback(async () => {
    try {
      setCounts(await api.counts());
    } catch {
      return;
    }
  }, []);

  const load = useCallback(
    async (mode: 'reset' | 'refresh') => {
      const id = ++request.current;
      const limit = mode === 'refresh' ? Math.max(PAGE_SIZE, entriesRef.current.length) : PAGE_SIZE;
      if (mode === 'reset' && entriesRef.current.length === 0) setStatus('loading');
      try {
        const page = await api.history(filter, query, 0, limit);
        if (id !== request.current) return;
        setEntries(page);
        setHasMore(page.length === limit);
        setStatus('ready');
        setError('');
      } catch (e) {
        if (id !== request.current) return;
        setError(errorText(e));
        setStatus('error');
      }
    },
    [filter, query],
  );

  const loadMore = useCallback(async () => {
    if (loadingMore.current || !hasMore) return;
    loadingMore.current = true;
    const id = request.current;
    try {
      const page = await api.history(filter, query, entriesRef.current.length, PAGE_SIZE);
      if (id !== request.current) return;
      setEntries((prev) => {
        const seen = new Set(prev.map((e) => e.id));
        return [...prev, ...page.filter((e) => !seen.has(e.id))];
      });
      setHasMore(page.length === PAGE_SIZE);
    } catch {
      return;
    } finally {
      loadingMore.current = false;
    }
  }, [filter, query, hasMore]);

  useEffect(() => {
    void load('reset');
  }, [load]);

  useEffect(() => {
    void refreshCounts();
  }, [refreshCounts]);

  const loadRef = useRef(load);
  loadRef.current = load;

  useEffect(
    () =>
      on<number>(EVENTS.changed, (id) => {
        void loadRef.current('refresh').then(() => captured.current?.(id));
        void refreshCounts();
      }),
    [refreshCounts],
  );

  const refresh = useCallback(async () => {
    await Promise.all([load('refresh'), refreshCounts()]);
  }, [load, refreshCounts]);

  return { entries, setEntries, status, error, hasMore, counts, setCounts, loadMore, refresh, reload: load };
}
