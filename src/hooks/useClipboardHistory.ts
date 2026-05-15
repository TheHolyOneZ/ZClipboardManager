import { useCallback, useEffect, useState } from 'react';
import { invoke } from '@tauri-apps/api/core';
import { listen } from '@tauri-apps/api/event';
import type { ClipboardItem, FilterCategory } from '../types/clipboard';

export function useClipboardHistory(filter: FilterCategory, query: string) {
  const [items, setItems] = useState<ClipboardItem[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchHistory = useCallback(async () => {
    try {
      const data = await invoke<ClipboardItem[]>('get_history', {
        filter: filter === 'all' ? null : filter,
        query: query.trim() || null,
      });
      setItems(data);
    } catch (e) {
      console.error('get_history error:', e);
    } finally {
      setLoading(false);
    }
  }, [filter, query]);

  useEffect(() => {
    setLoading(true);
    fetchHistory();
  }, [fetchHistory]);

  useEffect(() => {
    const unlisten = listen<ClipboardItem>('clipboard://new-item', (event) => {
      const newItem = event.payload;
      setItems((prev) => {
        if (prev.some((i) => i.id === newItem.id)) return prev;

        if (filter !== 'all' && filter !== 'favorites' && newItem.content_type !== filter) {
          return prev;
        }
        if (filter === 'favorites' && !newItem.is_favorite) return prev;
        return [newItem, ...prev];
      });
    });
    return () => { unlisten.then((fn) => fn()); };
  }, [filter]);

  const deleteItem = useCallback(async (id: number) => {
    await invoke('delete_item', { id });
    setItems((prev) => prev.filter((i) => i.id !== id));
  }, []);

  const toggleFavorite = useCallback(async (id: number) => {
    const newState = await invoke<boolean>('toggle_favorite', { id });
    setItems((prev) =>
      prev.map((i) => (i.id === id ? { ...i, is_favorite: newState } : i))
    );
  }, []);

  const copyItem = useCallback(async (id: number) => {
    await invoke('copy_item', { id });
  }, []);

  const clearHistory = useCallback(async (keepFavorites: boolean) => {
    await invoke('clear_history', { keep_favorites: keepFavorites });
    if (keepFavorites) {
      setItems((prev) => prev.filter((i) => i.is_favorite));
    } else {
      setItems([]);
    }
  }, []);

  return { items, loading, deleteItem, toggleFavorite, copyItem, clearHistory, refetch: fetchHistory };
}
