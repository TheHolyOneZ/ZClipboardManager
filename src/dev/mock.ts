import { mockIPC, mockWindows } from '@tauri-apps/api/mocks';
import { emit } from '@tauri-apps/api/event';
import type { ContentType, Counts, HistoryEntry, Settings } from '../types/clipboard';
import { DEFAULT_SETTINGS } from '../types/clipboard';

interface Row extends HistoryEntry {
  content: string;
}

interface MockState {
  rows: Row[];
  trash: Row[];
  settings: Settings;
  paused: boolean;
  hidden: boolean;
  maximized: boolean;
  clipboard: string;
  calls: { cmd: string; args: unknown }[];
  nextId: number;
}

const params = new URLSearchParams(location.search);
const MIN = 60_000;
const HOUR = 60 * MIN;
const DAY = 24 * HOUR;

function makeImage(w: number, h: number, hue: number): { thumb: string; content: string } {
  const draw = (cw: number, ch: number) => {
    const c = document.createElement('canvas');
    c.width = cw;
    c.height = ch;
    const g = c.getContext('2d')!;
    g.fillStyle = `hsl(${hue} 22% 16%)`;
    g.fillRect(0, 0, cw, ch);
    g.fillStyle = `hsl(${hue} 30% 26%)`;
    g.fillRect(0, 0, cw, ch * 0.09);
    g.fillStyle = `hsl(${hue} 18% 22%)`;
    g.fillRect(0, ch * 0.09, cw * 0.22, ch);
    g.fillStyle = `hsl(${(hue + 40) % 360} 55% 62%)`;
    for (let i = 0; i < 6; i++) g.fillRect(cw * 0.28, ch * (0.18 + i * 0.11), cw * (0.5 - i * 0.05), ch * 0.045);
    g.fillStyle = `hsl(${hue} 10% 70%)`;
    g.fillRect(cw * 0.04, ch * 0.16, cw * 0.14, ch * 0.03);
    g.fillRect(cw * 0.04, ch * 0.22, cw * 0.11, ch * 0.03);
    return c.toDataURL('image/png').split(',')[1];
  };
  const scale = Math.min(120 / w, 80 / h, 1);
  return { thumb: draw(Math.round(w * scale), Math.round(h * scale)), content: draw(Math.min(w, 320), Math.min(h, 180)) };
}

function seed(now: number): Row[] {
  const items: [ContentType, string, number, boolean?][] = [
    ['url', 'https://github.com/tauri-apps/tauri/issues/9241#issuecomment-2071834456', 2 * MIN],
    [
      'code',
      'fn main() {\n    let db = Database::open().expect("Failed to open database");\n    println!("{:?}", db.get_settings());\n}',
      6 * MIN,
    ],
    ['text', 'Meeting moved to Thursday 14:30, room 2.04. Bring the printed floor plan and the revised quote from the supplier.', 14 * MIN],
    ['image', '', 31 * MIN],
    ['text', 'Grüße aus Köln. Die Übergabe der Schlüssel ist am Freitag um 9 Uhr, bitte den Ausweis und die unterschriebene Mängelliste mitbringen.', 48 * MIN, true],
    ['code', 'pnpm tauri build --target x86_64-pc-windows-msvc --bundles nsis', 70 * MIN],
    ['text', 'invoice-2026-11-0417.pdf', 2 * HOUR],
    ['html', '<a href="https://zsync.eu/clipboardmanager/" class="download">Download for Windows</a>', 3 * HOUR],
    ['text', '東京駅の八重洲中央口で待ち合わせ。改札を出て右側の柱の前にいます。', 4 * HOUR],
    ['url', 'https://zsync.eu/clipboardmanager/', 5 * HOUR, true],
    [
      'code',
      '{\n  "max_history": 500,\n  "shortcut": "CommandOrControl+Shift+V",\n  "start_minimized": false\n}',
      7 * HOUR,
    ],
    ['text', 'OK', 9 * HOUR],
    ['image', '', 26 * HOUR],
    ['text', 'Tracking number 1Z 999 AA1 01 2345 6784, arriving between 10:00 and 12:00.', 27 * HOUR],
    ['text', 'hello@example.org', 2 * DAY + 3 * HOUR],
    [
      'code',
      'SELECT content_type, COUNT(*)\n  FROM clipboard_items\n GROUP BY content_type\n ORDER BY 2 DESC;',
      3 * DAY,
    ],
    ['text', 'The quick brown fox jumps over the lazy dog while the clipboard keeps a careful record of every sentence you copied this week, including this rather long one that will not fit on two lines.', 4 * DAY],
    ['url', 'https://developer.mozilla.org/en-US/docs/Web/CSS/overflow-wrap', 6 * DAY],
    ['text', 'Wi-Fi: Gaeste-2OG', 9 * DAY, true],
    ['code', 'git log --oneline --graph --decorate -n 20', 15 * DAY],
    ['text', '+49 221 555 0192', 40 * DAY],
    ['text', 'Remember: water the plants on the balcony.', 400 * DAY],
  ];
  for (let i = 0; i < 28; i++) items.push(['text', `Older note ${i + 1}: shipping label for order ${4100 + i}`, 41 * DAY + i * DAY]);
  let hue = 200;
  return items.map(([type, text, ago, fav], i) => {
    if (type === 'image') {
      const [w, h] = i === 3 ? [1920, 1080] : [1280, 720];
      const img = makeImage(w, h, (hue += 70));
      return {
        id: 500 - i,
        content_type: type,
        content: img.content,
        preview: `Image ${w}×${h}`,
        is_favorite: !!fav,
        created_at: now - ago,
        thumb: img.thumb,
        width: w,
        height: h,
      };
    }
    return {
      id: 500 - i,
      content_type: type,
      content: text,
      preview: text,
      is_favorite: !!fav,
      created_at: now - ago,
      thumb: null,
      width: null,
      height: null,
    };
  });
}

function detect(text: string): ContentType {
  if (/^(https?|ftp):\/\//.test(text.trim())) return 'url';
  if (text.includes('<') && (text.includes('</') || text.includes('/>'))) return 'html';
  if (/fn |def |function |[{}]|=>|->/.test(text) && text.length > 12) return 'code';
  return 'text';
}

function sorted(rows: Row[]): Row[] {
  return [...rows].sort((a, b) => b.created_at - a.created_at || b.id - a.id);
}

function entry(r: Row): HistoryEntry {
  const { content: _content, ...rest } = r;
  return rest;
}

function delay<T>(ms: number, value: T): Promise<T> {
  return new Promise((resolve) => setTimeout(() => resolve(value), ms));
}

export function installMock() {
  const now = Date.now();
  const state: MockState = {
    rows: params.has('empty') ? [] : seed(now),
    trash: [],
    settings: {
      ...DEFAULT_SETTINGS,
      hide_on_enter: params.has('hide'),
      theme: (params.get('theme') as Settings['theme']) ?? 'system',
    },
    paused: params.has('paused'),
    hidden: false,
    maximized: false,
    clipboard: '',
    calls: [],
    nextId: 1000,
  };

  const counts = (): Counts => {
    const c: Counts = { all: 0, text: 0, url: 0, code: 0, html: 0, image: 0, favorites: 0 };
    for (const r of state.rows) {
      c.all++;
      c[r.content_type]++;
      if (r.is_favorite) c.favorites++;
    }
    return c;
  };

  const capture = (text: string) => {
    const existing = state.rows.find((r) => r.content === text);
    if (existing) existing.created_at = Date.now();
    else
      state.rows.push({
        id: state.nextId++,
        content_type: detect(text),
        content: text,
        preview: text,
        is_favorite: false,
        created_at: Date.now(),
        thumb: null,
        width: null,
        height: null,
      });
    const id = existing?.id ?? state.nextId - 1;
    emit('clipboard://changed', id);
    return id;
  };

  mockWindows('main');
  mockIPC(
    async (cmd, raw) => {
      const args = (raw ?? {}) as Record<string, any>;
      state.calls.push({ cmd, args });
      switch (cmd) {
        case 'get_history': {
          if (params.has('error')) throw 'database is locked';
          const q = String(args.query ?? '').toLowerCase();
          const f = args.filter as string | null;
          const list = sorted(state.rows).filter((r) => {
            if (f === 'favorites' && !r.is_favorite) return false;
            if (f && f !== 'favorites' && r.content_type !== f) return false;
            if (!q) return true;
            const hay = r.content_type === 'image' ? r.preview : `${r.preview}\n${r.content}`;
            return hay.toLowerCase().includes(q);
          });
          const page = list.slice(args.offset ?? 0, (args.offset ?? 0) + (args.limit ?? 100)).map(entry);
          return params.has('loading') ? delay(60_000, page) : delay(80, page);
        }
        case 'get_counts':
          return counts();
        case 'delete_item': {
          const i = state.rows.findIndex((r) => r.id === args.id);
          if (i >= 0) state.trash.push(...state.rows.splice(i, 1));
          return null;
        }
        case 'restore_items': {
          const ids: number[] = args.ids;
          const back = state.trash.filter((r) => ids.includes(r.id));
          state.trash = state.trash.filter((r) => !ids.includes(r.id));
          state.rows.push(...back);
          return back.length;
        }
        case 'purge_trash':
          state.trash = state.trash.filter((r) => !(args.ids as number[]).includes(r.id));
          return null;
        case 'toggle_favorite': {
          const r = state.rows.find((x) => x.id === args.id);
          if (!r) throw 'Query returned no rows';
          r.is_favorite = !r.is_favorite;
          return r.is_favorite;
        }
        case 'copy_item': {
          const r = state.rows.find((x) => x.id === args.id);
          if (!r) throw 'That item is no longer in your history.';
          state.clipboard = r.content;
          setTimeout(() => {
            r.created_at = Date.now();
            emit('clipboard://changed', r.id);
          }, 500);
          return null;
        }
        case 'clear_history': {
          if (typeof args.keepFavorites !== 'boolean') throw 'invalid args `keepFavorites` for command `clear_history`';
          const gone = state.rows.filter((r) => !(args.keepFavorites && r.is_favorite));
          state.rows = state.rows.filter((r) => args.keepFavorites && r.is_favorite);
          state.trash.push(...gone);
          return gone.map((r) => r.id);
        }
        case 'get_settings':
          return state.settings;
        case 'save_settings': {
          const s = args.settings as Settings;
          if (/Delete/.test(s.shortcut)) throw `${s.shortcut} could not be registered. Another app may already use it.`;
          state.settings = { ...s, max_history: Math.min(2000, Math.max(50, s.max_history)) };
          return state.settings;
        }
        case 'suspend_shortcut':
          return null;
        case 'get_capture_paused':
          return state.paused;
        case 'set_capture_paused':
          state.paused = !!args.paused;
          emit('capture://paused', state.paused);
          return null;
        case 'get_data_path':
          return '/home/you/.local/share/clipboard-manager/history.db';
        case 'plugin:app|version':
          return '1.0.1';
        case 'plugin:opener|open_url':
          return null;
        case 'plugin:window|hide':
          state.hidden = true;
          return null;
        case 'plugin:window|is_maximized':
          return state.maximized;
        case 'plugin:window|toggle_maximize':
          state.maximized = !state.maximized;
          return null;
        default:
          if (cmd.startsWith('plugin:window|')) return null;
          console.warn('[mock] unhandled', cmd, args);
          return null;
      }
    },
    { shouldMockEvents: true },
  );

  Object.assign(window, {
    __mock: {
      state,
      capture,
      summon: () => {
        state.hidden = false;
        emit('app://summoned', null);
      },
    },
  });
}
