export const isMac = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.userAgent);

export const modKey = isMac ? 'Cmd' : 'Ctrl';

export function hasMod(e: { ctrlKey: boolean; metaKey: boolean }): boolean {
  return isMac ? e.metaKey : e.ctrlKey;
}

const MODIFIER_CODES = new Set([
  'ShiftLeft',
  'ShiftRight',
  'ControlLeft',
  'ControlRight',
  'AltLeft',
  'AltRight',
  'MetaLeft',
  'MetaRight',
  'OSLeft',
  'OSRight',
  'CapsLock',
  'Fn',
]);

const KEY_NAMES: Record<string, string> = {
  BACKQUOTE: '`',
  MINUS: '-',
  EQUAL: '=',
  BRACKETLEFT: '[',
  BRACKETRIGHT: ']',
  BACKSLASH: '\\',
  SEMICOLON: ';',
  QUOTE: "'",
  COMMA: ',',
  PERIOD: '.',
  SLASH: '/',
  ARROWUP: '↑',
  ARROWDOWN: '↓',
  ARROWLEFT: '←',
  ARROWRIGHT: '→',
  ESCAPE: 'Esc',
  DELETE: 'Del',
  PAGEUP: 'Page up',
  PAGEDOWN: 'Page down',
};

function keyLabel(token: string): string {
  const upper = token.toUpperCase();
  if (KEY_NAMES[upper]) return KEY_NAMES[upper];
  if (/^KEY[A-Z]$/.test(upper)) return upper.slice(3);
  if (/^DIGIT\d$/.test(upper)) return upper.slice(5);
  if (/^NUMPAD\d$/.test(upper)) return `Num ${upper.slice(6)}`;
  if (upper.length === 1) return upper;
  return token.charAt(0).toUpperCase() + token.slice(1);
}

export function shortcutParts(accelerator: string): string[] {
  return accelerator
    .split('+')
    .map((t) => t.trim())
    .filter(Boolean)
    .map((t) => {
      switch (t.toUpperCase()) {
        case 'COMMANDORCONTROL':
        case 'COMMANDORCTRL':
        case 'CMDORCTRL':
        case 'CMDORCONTROL':
          return isMac ? 'Cmd' : 'Ctrl';
        case 'CONTROL':
        case 'CTRL':
          return 'Ctrl';
        case 'SUPER':
        case 'COMMAND':
        case 'CMD':
        case 'META':
          return isMac ? 'Cmd' : 'Super';
        case 'ALT':
        case 'OPTION':
          return isMac ? 'Option' : 'Alt';
        case 'SHIFT':
          return 'Shift';
        default:
          return keyLabel(t);
      }
    });
}

export function shortcutText(accelerator: string): string {
  return shortcutParts(accelerator).join('+');
}

export type Recorded =
  | { kind: 'pending' }
  | { kind: 'invalid'; reason: string }
  | { kind: 'done'; accelerator: string };

export function recordShortcut(e: Pick<KeyboardEvent, 'code' | 'ctrlKey' | 'altKey' | 'shiftKey' | 'metaKey'>): Recorded {
  if (!e.code || MODIFIER_CODES.has(e.code)) return { kind: 'pending' };
  const mods: string[] = [];
  if (e.ctrlKey) mods.push('Ctrl');
  if (e.altKey) mods.push('Alt');
  if (e.shiftKey) mods.push('Shift');
  if (e.metaKey) mods.push('Super');
  const isFunctionKey = /^F\d{1,2}$/.test(e.code);
  if (mods.length === 0 && !isFunctionKey) {
    return { kind: 'invalid', reason: 'Hold Ctrl, Alt, Shift or Super with the key.' };
  }
  if (mods.length === 1 && mods[0] === 'Shift' && !isFunctionKey) {
    return { kind: 'invalid', reason: 'Shift alone would catch normal typing. Add Ctrl, Alt or Super.' };
  }
  return { kind: 'done', accelerator: [...mods, e.code].join('+') };
}

const timeFmt = new Intl.DateTimeFormat(undefined, { hour: 'numeric', minute: '2-digit' });
const weekdayFmt = new Intl.DateTimeFormat(undefined, { weekday: 'short' });
const dayFmt = new Intl.DateTimeFormat(undefined, { day: 'numeric', month: 'short' });
const yearFmt = new Intl.DateTimeFormat(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
const fullFmt = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' });

function startOfDay(d: Date): number {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
}

export function shortTime(ms: number, now = Date.now()): string {
  const date = new Date(ms);
  const today = startOfDay(new Date(now));
  const day = startOfDay(date);
  const days = Math.round((today - day) / 86_400_000);
  if (days <= 0) return timeFmt.format(date);
  if (days === 1) return 'Yesterday';
  if (days < 7) return weekdayFmt.format(date);
  if (date.getFullYear() === new Date(now).getFullYear()) return dayFmt.format(date);
  return yearFmt.format(date);
}

export function fullTime(ms: number): string {
  return fullFmt.format(new Date(ms));
}

export function plural(n: number, one: string, many: string): string {
  return `${n.toLocaleString()} ${n === 1 ? one : many}`;
}

export function snippet(text: string, max = 40): string {
  const flat = text.replace(/\s+/g, ' ').trim();
  return flat.length > max ? `${flat.slice(0, max - 1).trimEnd()}…` : flat;
}
