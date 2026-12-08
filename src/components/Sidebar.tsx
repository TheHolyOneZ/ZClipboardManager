import { useLayoutEffect, useRef, type KeyboardEvent as ReactKeyboardEvent, type ReactNode } from 'react';
import { Braces, Clipboard, CodeXml, FileText, Image, Link, Pause, Play, Star } from 'lucide-react';
import type { Counts, FilterCategory } from '../types/clipboard';
import { slideTo } from '../lib/motion';
import styles from './Sidebar.module.css';

const ICON = { size: 15, strokeWidth: 1.75 };

export const CATEGORIES: { id: FilterCategory; label: string; icon: ReactNode }[] = [
  { id: 'all', label: 'All items', icon: <Clipboard {...ICON} /> },
  { id: 'text', label: 'Text', icon: <FileText {...ICON} /> },
  { id: 'url', label: 'Links', icon: <Link {...ICON} /> },
  { id: 'code', label: 'Code', icon: <Braces {...ICON} /> },
  { id: 'html', label: 'HTML', icon: <CodeXml {...ICON} /> },
  { id: 'image', label: 'Images', icon: <Image {...ICON} /> },
  { id: 'favorites', label: 'Favourites', icon: <Star {...ICON} /> },
];

interface SidebarProps {
  active: FilterCategory;
  counts: Counts;
  paused: boolean;
  onChange: (cat: FilterCategory) => void;
  onTogglePause: () => void;
}

export function Sidebar({ active, counts, paused, onChange, onTogglePause }: SidebarProps) {
  const nav = useRef<HTMLDivElement>(null);
  const marker = useRef<HTMLSpanElement>(null);
  const first = useRef(true);

  useLayoutEffect(() => {
    const place = (animate: boolean) => {
      const el = nav.current?.querySelector<HTMLElement>('[aria-current="true"]');
      if (!el) return;
      slideTo(marker.current, { y: el.offsetTop, height: el.offsetHeight, width: el.offsetWidth }, animate);
    };
    place(!first.current);
    first.current = false;
    const ro = new ResizeObserver(() => place(false));
    if (nav.current) ro.observe(nav.current);
    return () => ro.disconnect();
  }, [active]);

  function onKeyDown(e: ReactKeyboardEvent) {
    if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
    const buttons = Array.from(nav.current?.querySelectorAll<HTMLButtonElement>('button') ?? []);
    const i = buttons.indexOf(document.activeElement as HTMLButtonElement);
    if (i < 0) return;
    e.preventDefault();
    e.stopPropagation();
    buttons[(i + (e.key === 'ArrowDown' ? 1 : buttons.length - 1)) % buttons.length].focus();
  }

  return (
    <aside className={styles.sidebar}>
      <nav ref={nav} className={styles.nav} aria-label="Filter by type" onKeyDown={onKeyDown}>
        <span ref={marker} className={styles.marker} aria-hidden />
        {CATEGORIES.map((cat) => {
          const n = counts[cat.id];
          return (
            <button
              key={cat.id}
              type="button"
              className={styles.item}
              aria-current={active === cat.id}
              data-tip={`${cat.label}  ${n.toLocaleString()}`}
              data-tip-side="right"
              onClick={() => onChange(cat.id)}
            >
              <span className={styles.icon}>{cat.icon}</span>
              <span className={styles.label}>{cat.label}</span>
              <span className={`${styles.count} num`}>
                {n.toLocaleString()}
              </span>
            </button>
          );
        })}
      </nav>

      <button
        type="button"
        className={styles.capture}
        aria-pressed={paused}
        data-tip={paused ? 'Resume capture' : 'Pause capture'}
        data-tip-side="right"
        onClick={onTogglePause}
      >
        <span className={styles.icon}>{paused ? <Play {...ICON} /> : <Pause {...ICON} />}</span>
        <span className={styles.label}>{paused ? 'Resume capture' : 'Pause capture'}</span>
      </button>
    </aside>
  );
}
