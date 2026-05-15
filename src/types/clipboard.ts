export type ContentType = 'text' | 'url' | 'code' | 'html' | 'image';

export interface ClipboardItem {
  id: number;
  content_type: ContentType;
  content: string;
  preview: string;
  is_favorite: boolean;
  created_at: number;
  hash: string;
}

export interface Settings {
  max_history: number;
  shortcut: string;
  start_minimized: boolean;
  play_sound: boolean;
}

export type FilterCategory = 'all' | ContentType | 'favorites';
