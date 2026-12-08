import { useCallback, useEffect, useRef, useState } from 'react';

export function useSearch(debounceMs = 120) {
  const [query, setQueryState] = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const setQuery = useCallback(
    (value: string, immediate = false) => {
      setQueryState(value);
      if (timer.current) clearTimeout(timer.current);
      if (immediate || value === '') {
        setDebouncedQuery(value);
        return;
      }
      timer.current = setTimeout(() => setDebouncedQuery(value), debounceMs);
    },
    [debounceMs],
  );

  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    [],
  );

  return { query, debouncedQuery, setQuery };
}
