import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Check, Trash2, TriangleAlert, X } from 'lucide-react';
import { Button } from './index';
import s from './ui.module.css';

export type ToastTone = 'accent' | 'neutral' | 'danger';
export type ToastIcon = 'check' | 'trash' | 'alert';

export interface ToastInput {
  title: string;
  detail?: string;
  tone?: ToastTone;
  icon?: ToastIcon;
  duration?: number;
  undo?: () => void | Promise<void>;
  onExpire?: () => void;
}

interface Toast extends ToastInput {
  id: number;
}

interface ToastApi {
  show: (t: ToastInput) => number;
  dismiss: (id: number) => void;
  undoLast: () => boolean;
}

const Ctx = createContext<ToastApi | null>(null);

export function useToasts(): ToastApi {
  const api = useContext(Ctx);
  if (!api) throw new Error('useToasts outside ToastProvider');
  return api;
}

const ICONS = {
  check: Check,
  trash: Trash2,
  alert: TriangleAlert,
};

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const nextId = useRef(1);
  const list = useRef<Toast[]>([]);
  list.current = toasts;

  const finish = useCallback((id: number, expired: boolean) => {
    const t = list.current.find((x) => x.id === id);
    if (!t) return;
    list.current = list.current.filter((x) => x.id !== id);
    setToasts((prev) => prev.filter((x) => x.id !== id));
    if (expired) t.onExpire?.();
  }, []);

  const show = useCallback((input: ToastInput) => {
    const id = nextId.current++;
    const next = [...list.current, { ...input, id }];
    const overflow = next.slice(0, Math.max(0, next.length - 3));
    list.current = next.slice(-3);
    setToasts(list.current);
    overflow.forEach((o) => o.onExpire?.());
    return id;
  }, []);

  const runUndo = useCallback(
    (id: number) => {
      const t = list.current.find((x) => x.id === id);
      if (!t?.undo) return;
      list.current = list.current.filter((x) => x.id !== id);
      setToasts((prev) => prev.filter((x) => x.id !== id));
      void t.undo();
    },
    [],
  );

  const undoLast = useCallback(() => {
    const last = [...list.current].reverse().find((t) => t.undo);
    if (!last) return false;
    runUndo(last.id);
    return true;
  }, [runUndo]);

  const api = useMemo<ToastApi>(() => ({ show, dismiss: (id) => finish(id, true), undoLast }), [show, finish, undoLast]);

  return (
    <Ctx.Provider value={api}>
      {children}
      <div className={s.toasts} role="status" aria-live="polite">
        {toasts.map((t) => (
          <ToastView key={t.id} toast={t} onExpire={() => finish(t.id, true)} onUndo={() => runUndo(t.id)} />
        ))}
      </div>
    </Ctx.Provider>
  );
}

function ToastView({ toast, onExpire, onUndo }: { toast: Toast; onExpire: () => void; onUndo: () => void }) {
  const duration = toast.duration ?? (toast.undo ? 6000 : toast.tone === 'danger' ? 7000 : 2600);
  const remaining = useRef(duration);
  const started = useRef(Date.now());
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [paused, setPaused] = useState(false);
  const Icon = ICONS[toast.icon ?? (toast.tone === 'danger' ? 'alert' : 'check')];

  useEffect(() => {
    if (paused) return;
    started.current = Date.now();
    timer.current = setTimeout(onExpire, remaining.current);
    return () => {
      if (timer.current) clearTimeout(timer.current);
      remaining.current -= Date.now() - started.current;
    };
  }, [paused, onExpire]);

  return (
    <div
      className={s.toast}
      data-tone={toast.tone ?? 'neutral'}
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
    >
      <Icon size={15} strokeWidth={1.75} className={s.toastIcon} data-tone={toast.tone ?? 'neutral'} />
      <span className={s.toastText}>
        <strong>{toast.title}</strong>
        {toast.detail && <span className={s.toastDetail}> {toast.detail}</span>}
      </span>
      {toast.undo && (
        <Button size="sm" variant="quiet" keys="CommandOrControl+Z" onClick={onUndo}>
          Undo
        </Button>
      )}
      <button type="button" className={s.iconBtn} aria-label="Dismiss" onClick={onExpire}>
        <X size={14} strokeWidth={1.75} />
      </button>
      <span className={s.toastTimer} style={{ animationDuration: `${duration}ms` }} />
    </div>
  );
}
