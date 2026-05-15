import { useCallback, useRef, useState } from 'react';

export function useSearch(debounceMs = 150) {
  const [query, setQuery] = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const handleChange = useCallback((value: string) => {
    setQuery(value);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => setDebouncedQuery(value), debounceMs);
  }, [debounceMs]);

  return { query, debouncedQuery, setQuery: handleChange };
}
