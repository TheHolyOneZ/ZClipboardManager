import {
  forwardRef,
  memo,
  useCallback,
  useEffect,
  useImperativeHandle,
  useLayoutEffect,
  useRef,
  type ReactNode,
} from 'react';
import { Braces, Copy, FileText, Image as ImageIcon, Link, RotateCcw, Star, Trash2, CodeXml } from 'lucide-react';
import type { FilterCategory, HistoryEntry } from '../types/clipboard';
import { fullTime, modKey, shortTime, snippet } from '../lib/format';
import { dropIn, liftCopy, slideTo } from '../lib/motion';
import { Button, IconButton, Keys, SpikeMark } from './ui';
import styles from './HistoryList.module.css';

const ICON = { size: 14, strokeWidth: 1.75 };

const TYPE_ICON: Record<HistoryEntry['content_type'], ReactNode> = {
  text: <FileText {...ICON} />,
  url: <Link {...ICON} />,
  code: <Braces {...ICON} />,
  html: <CodeXml {...ICON} />,
  image: <ImageIcon {...ICON} />,
};

const TYPE_LABEL: Record<HistoryEntry['content_type'], string> = {
  text: 'Text',
  url: 'Link',
  code: 'Code',
  html: 'HTML',
  image: 'Image',
};

const FILTER_NOUN: Record<FilterCategory, string> = {
  all: 'items',
  text: 'text',
  url: 'links',
  code: 'code',
  html: 'HTML',
  image: 'images',
  favorites: 'favourites',
};

function highlight(text: string, query: string): ReactNode {
  const q = query.trim();
  if (!q) return text;
  const lower = text.toLowerCase();
  const needle = q.toLowerCase();
  const parts: ReactNode[] = [];
  let at = 0;
  let hit = lower.indexOf(needle);
  while (hit >= 0 && parts.length < 40) {
    if (hit > at) parts.push(text.slice(at, hit));
    parts.push(<mark key={hit}>{text.slice(hit, hit + needle.length)}</mark>);
    at = hit + needle.length;
    hit = lower.indexOf(needle, at);
  }
  parts.push(text.slice(at));
  return parts;
}

interface RowProps {
  entry: HistoryEntry;
  selected: boolean;
  query: string;
  now: number;
  onSelect: (id: number) => void;
  onCopy: (id: number) => void;
  onDelete: (id: number) => void;
  onFavorite: (id: number) => void;
}

const Row = memo(function Row({ entry, selected, query, now, onSelect, onCopy, onDelete, onFavorite }: RowProps) {
  const isImage = entry.content_type === 'image';
  const isCode = entry.content_type === 'code' || entry.content_type === 'html';
  const label = isImage
    ? `Image, ${entry.width ?? '?'} by ${entry.height ?? '?'}`
    : `${TYPE_LABEL[entry.content_type]}: ${snippet(entry.preview, 80)}`;
  const tab = selected ? 0 : -1;

  let body: ReactNode;
  if (isImage) {
    body = (
      <div className={styles.image}>
        {entry.thumb ? (
          <img className={styles.thumb} src={`data:image/png;base64,${entry.thumb}`} alt="" draggable={false} />
        ) : (
          <span className={styles.thumb} />
        )}
        <span className={`${styles.dims} mono`}>
          {entry.width && entry.height ? `${entry.width} × ${entry.height}` : 'Image'}
        </span>
      </div>
    );
  } else if (isCode) {
    body = <pre className={`${styles.code} mono`}>{highlight(entry.preview, query)}</pre>;
  } else {
    body = (
      <p className={entry.content_type === 'url' ? styles.url : styles.text}>{highlight(entry.preview, query)}</p>
    );
  }

  return (
    <li className={styles.row} data-id={entry.id} data-selected={selected} data-type={entry.content_type}>
      <span className={styles.hole} aria-hidden />
      <span className={styles.type} aria-hidden title={TYPE_LABEL[entry.content_type]}>
        {TYPE_ICON[entry.content_type]}
      </span>
      <div
        className={styles.main}
        role="button"
        tabIndex={tab}
        aria-label={label}
        aria-current={selected}
        data-row-focus
        onFocus={() => onSelect(entry.id)}
        onMouseDown={() => onSelect(entry.id)}
        onDoubleClick={() => onCopy(entry.id)}
      >
        {body}
      </div>
      <div className={styles.meta}>
        {entry.is_favorite && <Star size={12} strokeWidth={1.75} className={styles.fav} aria-label="Favourite" />}
        <time className={`${styles.time} num`} dateTime={new Date(entry.created_at).toISOString()} title={fullTime(entry.created_at)}>
          {shortTime(entry.created_at, now)}
        </time>
      </div>
      <div className={styles.actions}>
        <IconButton
          tabIndex={tab}
          label={entry.is_favorite ? 'Remove from favourites' : 'Add to favourites'}
          tip={`${entry.is_favorite ? 'Unfavourite' : 'Favourite'}  ${modKey}+D`}
          tipSide="left"
          aria-pressed={entry.is_favorite}
          className={styles.action}
          onClick={() => onFavorite(entry.id)}
        >
          <Star {...ICON} fill={entry.is_favorite ? 'currentColor' : 'none'} />
        </IconButton>
        <IconButton tabIndex={tab} label="Delete" tip="Delete  Del" tipSide="left" className={styles.action} onClick={() => onDelete(entry.id)}>
          <Trash2 {...ICON} />
        </IconButton>
        <IconButton
          tabIndex={tab}
          label="Copy"
          tip="Copy  Enter"
          tipSide="left"
          className={styles.action}
          onClick={() => onCopy(entry.id)}
        >
          <Copy {...ICON} />
        </IconButton>
      </div>
    </li>
  );
});

export interface HistoryListHandle {
  focusSelected: () => void;
  revealSelected: () => void;
  pulseCopy: (id: number) => void;
  dropIn: (id: number) => void;
}

interface HistoryListProps {
  entries: HistoryEntry[];
  status: 'loading' | 'ready' | 'error';
  error: string;
  selectedId: number | null;
  filter: FilterCategory;
  query: string;
  totalAll: number;
  paused: boolean;
  shortcut: string;
  hasMore: boolean;
  onSelect: (id: number) => void;
  onCopy: (id: number) => void;
  onDelete: (id: number) => void;
  onFavorite: (id: number) => void;
  onLoadMore: () => void;
  onClearSearch: () => void;
  onShowAll: () => void;
  onRetry: () => void;
  onResume: () => void;
}

export const HistoryList = forwardRef<HistoryListHandle, HistoryListProps>(function HistoryList(props, ref) {
  const { entries, status, selectedId, query, hasMore, onLoadMore } = props;
  const scroller = useRef<HTMLDivElement>(null);
  const track = useRef<HTMLDivElement>(null);
  const marker = useRef<HTMLSpanElement>(null);
  const placed = useRef(false);
  const now = Date.now();

  const rowEl = useCallback(
    (id: number | null) => (id == null ? null : track.current?.querySelector<HTMLLIElement>(`li[data-id="${id}"]`) ?? null),
    [],
  );

  const placeMarker = useCallback(
    (animate: boolean) => {
      const li = rowEl(selectedId);
      if (!li || !marker.current) {
        if (marker.current) marker.current.style.opacity = '0';
        placed.current = false;
        return;
      }
      marker.current.style.opacity = '1';
      slideTo(marker.current, { y: li.offsetTop + 6, height: Math.max(li.offsetHeight - 12, 10) }, animate && placed.current);
      placed.current = true;
    },
    [rowEl, selectedId],
  );

  useLayoutEffect(() => {
    placeMarker(true);
  }, [placeMarker, entries]);

  useEffect(() => {
    const el = track.current;
    if (!el) return;
    const ro = new ResizeObserver(() => placeMarker(false));
    ro.observe(el);
    return () => ro.disconnect();
  }, [placeMarker, status, entries.length === 0]);

  useImperativeHandle(
    ref,
    () => ({
      focusSelected() {
        const li = rowEl(selectedId);
        const target = li?.querySelector<HTMLElement>('[data-row-focus]');
        if (target) {
          target.focus({ preventScroll: true });
          li?.scrollIntoView({ block: 'nearest' });
        } else {
          scroller.current?.focus();
        }
      },
      revealSelected() {
        rowEl(selectedId)?.scrollIntoView({ block: 'nearest' });
      },
      pulseCopy(id: number) {
        const li = rowEl(id);
        if (!li || !track.current) return;
        const ghost = document.createElement('div');
        ghost.className = styles.ghost;
        ghost.style.top = `${li.offsetTop}px`;
        ghost.style.height = `${li.offsetHeight}px`;
        track.current.appendChild(ghost);
        liftCopy(ghost, () => ghost.remove());
      },
      dropIn(id: number) {
        dropIn(rowEl(id));
      },
    }),
    [rowEl, selectedId],
  );

  function onScroll() {
    const el = scroller.current;
    if (!el || !hasMore) return;
    if (el.scrollTop + el.clientHeight > el.scrollHeight - 400) onLoadMore();
  }

  let content: ReactNode;
  if (status === 'error') {
    content = <ErrorState message={props.error} onRetry={props.onRetry} />;
  } else if (status === 'loading' && entries.length === 0) {
    content = <Skeleton />;
  } else if (entries.length === 0) {
    content = <EmptyState {...props} />;
  } else {
    content = (
      <div ref={track} className={styles.track}>
        <span ref={marker} className={styles.marker} aria-hidden />
        <ul className={styles.list} aria-label="Clipboard history">
          {entries.map((entry) => (
            <Row
              key={entry.id}
              entry={entry}
              selected={entry.id === selectedId}
              query={query}
              now={now}
              onSelect={props.onSelect}
              onCopy={props.onCopy}
              onDelete={props.onDelete}
              onFavorite={props.onFavorite}
            />
          ))}
        </ul>
        {hasMore && <div className={styles.more}>Loading older items</div>}
      </div>
    );
  }

  return (
    <div ref={scroller} className={styles.scroller} onScroll={onScroll} tabIndex={-1} data-list-scroller>
      {content}
    </div>
  );
});

function Skeleton() {
  return (
    <div className={styles.track} aria-busy="true" aria-label="Loading your history">
      <ul className={styles.list}>
        {[62, 88, 45, 74, 56, 81, 39, 67].map((w, i) => (
          <li key={i} className={`${styles.row} ${styles.skeleton}`} style={{ opacity: 1 - i * 0.11 }}>
            <span className={styles.hole} aria-hidden />
            <span className={styles.type} />
            <span className={styles.bar} style={{ width: `${w}%` }} />
            <span className={styles.barShort} />
          </li>
        ))}
      </ul>
    </div>
  );
}

function Empty({ title, children, action }: { title: string; children: ReactNode; action?: ReactNode }) {
  return (
    <div className={styles.empty} role="status">
      <span className={styles.emptyTile} aria-hidden>
        <SpikeMark size={20} />
      </span>
      <h2 className={styles.emptyTitle}>{title}</h2>
      <p className={styles.emptyText}>{children}</p>
      {action}
    </div>
  );
}

function EmptyState({
  filter,
  query,
  totalAll,
  paused,
  shortcut,
  onClearSearch,
  onShowAll,
  onResume,
}: HistoryListProps) {
  const q = query.trim();
  if (q) {
    return (
      <Empty
        title={`Nothing matches “${snippet(q, 32)}”`}
        action={
          <div className={styles.emptyActions}>
            <Button size="sm" variant="secondary" keys="Esc" onClick={onClearSearch}>
              Clear search
            </Button>
            {filter !== 'all' && (
              <Button size="sm" variant="quiet" onClick={onShowAll}>
                Search all items
              </Button>
            )}
          </div>
        }
      >
        {filter === 'all'
          ? 'Check the spelling, or try a shorter part of the text.'
          : `Only ${FILTER_NOUN[filter]} are searched right now.`}
      </Empty>
    );
  }
  if (paused && totalAll === 0) {
    return (
      <Empty
        title="Capture is paused"
        action={
          <Button size="sm" variant="primary" onClick={onResume}>
            Resume capture
          </Button>
        }
      >
        Nothing you copy is saved until you resume.
      </Empty>
    );
  }
  if (totalAll === 0 || filter === 'all') {
    return (
      <Empty title="Your history is empty">
        Copy something and it shows up here. Press <Keys combo={shortcut} className={styles.inlineKeys} /> to bring
        this window back.
      </Empty>
    );
  }
  if (filter === 'favorites') {
    return (
      <Empty title="No favourites yet">
        Select an item and press <Keys combo="CommandOrControl+D" className={styles.inlineKeys} /> to keep it here.
        Favourites never drop off and stay when you clear your history.
      </Empty>
    );
  }
  const noun = FILTER_NOUN[filter];
  return (
    <Empty
      title={`No ${noun} yet`}
      action={
        <Button size="sm" variant="quiet" onClick={onShowAll}>
          Show all items
        </Button>
      }
    >
      {filter === 'image'
        ? 'Images you copy, like screenshots, show up here with their size.'
        : `When you copy ${noun === 'text' ? 'plain text' : noun}, it shows up here.`}
    </Empty>
  );
}

function ErrorState({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <Empty
      title="Your history could not be loaded"
      action={
        <Button size="sm" variant="secondary" onClick={onRetry}>
          <RotateCcw size={13} strokeWidth={1.75} />
          Try again
        </Button>
      }
    >
      <span className={styles.errorText}>{message}</span>
    </Empty>
  );
}
