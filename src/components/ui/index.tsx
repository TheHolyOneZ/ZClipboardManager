import {
  forwardRef,
  useEffect,
  useLayoutEffect,
  useRef,
  type ButtonHTMLAttributes,
  type KeyboardEvent as ReactKeyboardEvent,
  type ReactNode,
} from 'react';
import { X } from 'lucide-react';
import { shortcutParts } from '../../lib/format';
import { slideTo } from '../../lib/motion';
import s from './ui.module.css';

export { s as uiStyles };

type Variant = 'primary' | 'secondary' | 'quiet' | 'danger' | 'dangerSolid';

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  size?: 'sm' | 'md';
  keys?: string;
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { variant = 'secondary', size = 'md', keys, className, children, type = 'button', ...rest },
  ref,
) {
  return (
    <button
      ref={ref}
      type={type}
      className={[s.btn, s[variant], size === 'sm' ? s.sm : '', className ?? ''].join(' ')}
      {...rest}
    >
      {children}
      {keys && <Keys combo={keys} />}
    </button>
  );
});

interface IconButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  label: string;
  tip?: string;
  tipSide?: 'left' | 'right' | 'end';
}

export const IconButton = forwardRef<HTMLButtonElement, IconButtonProps>(function IconButton(
  { label, tip, tipSide, className, children, type = 'button', ...rest },
  ref,
) {
  return (
    <button
      ref={ref}
      type={type}
      aria-label={label}
      data-tip={tip ?? label}
      data-tip-side={tipSide}
      className={[s.iconBtn, className ?? ''].join(' ')}
      {...rest}
    >
      {children}
    </button>
  );
});

export function Keys({ combo, className }: { combo: string; className?: string }) {
  return (
    <span className={[s.keys, className ?? ''].join(' ')}>
      {shortcutParts(combo).map((part, i) => (
        <kbd key={`${part}-${i}`} className={s.kbd}>
          {part}
        </kbd>
      ))}
    </span>
  );
}

export function Switch({
  checked,
  onChange,
  label,
  id,
}: {
  checked: boolean;
  onChange: (v: boolean) => void;
  label: string;
  id?: string;
}) {
  return (
    <button
      id={id}
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      className={s.switch}
      onClick={() => onChange(!checked)}
    />
  );
}

export function Segmented<T extends string>({
  value,
  options,
  onChange,
  label,
}: {
  value: T;
  options: { value: T; label: string }[];
  onChange: (v: T) => void;
  label: string;
}) {
  const root = useRef<HTMLDivElement>(null);
  const thumb = useRef<HTMLSpanElement>(null);
  const first = useRef(true);

  useLayoutEffect(() => {
    const el = root.current?.querySelector<HTMLElement>('[aria-checked="true"]');
    if (!el) return;
    slideTo(thumb.current, { x: el.offsetLeft, width: el.offsetWidth }, !first.current);
    first.current = false;
  }, [value]);

  function onKeyDown(e: ReactKeyboardEvent) {
    const i = options.findIndex((o) => o.value === value);
    let next = -1;
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') next = (i + 1) % options.length;
    if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') next = (i - 1 + options.length) % options.length;
    if (next < 0) return;
    e.preventDefault();
    onChange(options[next].value);
    root.current?.querySelectorAll<HTMLElement>('[role="radio"]')[next]?.focus();
  }

  return (
    <div ref={root} role="radiogroup" aria-label={label} className={s.segmented} onKeyDown={onKeyDown}>
      <span ref={thumb} className={s.segThumb} aria-hidden />
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          role="radio"
          aria-checked={o.value === value}
          tabIndex={o.value === value ? 0 : -1}
          className={s.segOption}
          onClick={() => onChange(o.value)}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

const FOCUSABLE =
  'button:not([disabled]):not([tabindex="-1"]), input:not([disabled]), [href], [tabindex]:not([tabindex="-1"])';

export function Dialog({
  title,
  description,
  onClose,
  children,
  footer,
  footNote,
  size = 'md',
  initialFocus,
  labelledBy = 'dialog-title',
}: {
  title: ReactNode;
  description?: ReactNode;
  onClose: () => void;
  children?: ReactNode;
  footer?: ReactNode;
  footNote?: ReactNode;
  size?: 'sm' | 'md';
  initialFocus?: string;
  labelledBy?: string;
}) {
  const panel = useRef<HTMLDivElement>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    const before = document.activeElement as HTMLElement | null;
    const el = panel.current;
    const target =
      (initialFocus && el?.querySelector<HTMLElement>(initialFocus)) ||
      el?.querySelector<HTMLElement>('[data-autofocus]') ||
      el?.querySelector<HTMLElement>(`[data-dialog-body] :is(${FOCUSABLE})`) ||
      el?.querySelector<HTMLElement>(`footer :is(${FOCUSABLE})`) ||
      el?.querySelector<HTMLElement>(FOCUSABLE);
    target?.focus();
    return () => {
      if (before && document.contains(before)) before.focus();
    };
  }, [initialFocus]);

  function onKeyDown(e: ReactKeyboardEvent) {
    if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      onCloseRef.current();
      return;
    }
    if (e.key !== 'Tab' || !panel.current) return;
    const items = Array.from(panel.current.querySelectorAll<HTMLElement>(FOCUSABLE)).filter(
      (n) => n.offsetParent !== null,
    );
    if (items.length === 0) return;
    const firstItem = items[0];
    const lastItem = items[items.length - 1];
    if (e.shiftKey && document.activeElement === firstItem) {
      e.preventDefault();
      lastItem.focus();
    } else if (!e.shiftKey && document.activeElement === lastItem) {
      e.preventDefault();
      firstItem.focus();
    }
  }

  return (
    <div
      className={s.scrim}
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      onKeyDown={onKeyDown}
    >
      <div
        ref={panel}
        role="dialog"
        aria-modal="true"
        aria-labelledby={labelledBy}
        className={[s.dialog, size === 'sm' ? s.dialogSm : ''].join(' ')}
      >
        <header className={s.dialogHead}>
          <h2 id={labelledBy} className={s.dialogTitle}>
            {title}
          </h2>
          {description && <p className={s.dialogDesc}>{description}</p>}
          <IconButton label="Close" tip="Close  Esc" tipSide="end" className={s.dialogClose} onClick={onClose}>
            <X size={15} strokeWidth={1.75} />
          </IconButton>
        </header>
        {children && (
          <div className={s.dialogBody} data-dialog-body>
            {children}
          </div>
        )}
        {footer && (
          <footer className={s.dialogFoot}>
            {footNote && <span className={s.dialogFootNote}>{footNote}</span>}
            {footer}
          </footer>
        )}
      </div>
    </div>
  );
}

export function SpikeMark({ size = 16, className }: { size?: number; className?: string }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.75}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden
    >
      <rect x="3" y="5.5" width="14" height="5.5" rx="1" transform="rotate(-11 10 8.25)" />
      <rect x="7" y="12.5" width="14" height="5.5" rx="1" transform="rotate(8 14 15.25)" />
      <path d="M12 2v19.5" />
      <path d="M6.5 21.5h11" />
    </svg>
  );
}
