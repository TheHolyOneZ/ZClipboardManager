export type ContentType = 'text' | 'url' | 'code' | 'html' | 'image';

export type FilterCategory = 'all' | ContentType | 'favorites';

export interface HistoryEntry {
  id: number;
  content_type: ContentType;
  preview: string;
  is_favorite: boolean;
  created_at: number;
  thumb: string | null;
  width: number | null;
  height: number | null;
}

export interface Counts {
  all: number;
  text: number;
  url: number;
  code: number;
  html: number;
  image: number;
  favorites: number;
}

export type Theme = 'system' | 'light' | 'dark';

export interface Settings {
  max_history: number;
  shortcut: string;
  start_minimized: boolean;
  hide_on_enter: boolean;
  theme: Theme;
}

export const DEFAULT_SETTINGS: Settings = {
  max_history: 500,
  shortcut: 'CommandOrControl+Shift+V',
  start_minimized: false,
  hide_on_enter: false,
  theme: 'system',
};

export const EMPTY_COUNTS: Counts = {
  all: 0,
  text: 0,
  url: 0,
  code: 0,
  html: 0,
  image: 0,
  favorites: 0,
};
