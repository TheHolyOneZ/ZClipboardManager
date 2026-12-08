import { invoke } from '@tauri-apps/api/core';
import { listen, type UnlistenFn } from '@tauri-apps/api/event';
import type { Counts, FilterCategory, HistoryEntry, Settings } from '../types/clipboard';

export const EVENTS = {
  changed: 'clipboard://changed',
  paused: 'capture://paused',
  summoned: 'app://summoned',
} as const;

export const PAGE_SIZE = 100;

export function errorText(e: unknown): string {
  if (typeof e === 'string') return e;
  if (e instanceof Error) return e.message;
  return 'Something went wrong.';
}

export const api = {
  history: (filter: FilterCategory, query: string, offset: number, limit = PAGE_SIZE) =>
    invoke<HistoryEntry[]>('get_history', {
      filter: filter === 'all' ? null : filter,
      query: query.trim() || null,
      offset,
      limit,
    }),
  counts: () => invoke<Counts>('get_counts'),
  remove: (id: number) => invoke<void>('delete_item', { id }),
  restore: (ids: number[]) => invoke<number>('restore_items', { ids }),
  purge: (ids: number[]) => invoke<void>('purge_trash', { ids }),
  toggleFavorite: (id: number) => invoke<boolean>('toggle_favorite', { id }),
  copy: (id: number) => invoke<void>('copy_item', { id }),
  clear: (keepFavorites: boolean) => invoke<number[]>('clear_history', { keepFavorites }),
  settings: () => invoke<Settings>('get_settings'),
  saveSettings: (settings: Settings) => invoke<Settings>('save_settings', { settings }),
  suspendShortcut: (suspended: boolean) => invoke<void>('suspend_shortcut', { suspended }),
  capturePaused: () => invoke<boolean>('get_capture_paused'),
  setCapturePaused: (paused: boolean) => invoke<void>('set_capture_paused', { paused }),
  dataPath: () => invoke<string>('get_data_path'),
};

export function on<T>(event: string, handler: (payload: T) => void): () => void {
  let stop: UnlistenFn | null = null;
  let cancelled = false;
  listen<T>(event, (e) => handler(e.payload))
    .then((fn) => {
      if (cancelled) fn();
      else stop = fn;
    })
    .catch(() => {});
  return () => {
    cancelled = true;
    stop?.();
  };
}
