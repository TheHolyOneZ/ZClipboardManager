import { useCallback, useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent as ReactKeyboardEvent } from 'react';
import { getCurrentWindow } from '@tauri-apps/api/window';
import { AboutDialog } from './components/AboutDialog';
import { ConfirmDialog } from './components/ConfirmDialog';
import { HistoryList, type HistoryListHandle } from './components/HistoryList';
import { KeyStrip } from './components/KeyStrip';
import { SearchField } from './components/SearchField';
import { SettingsDialog } from './components/SettingsDialog';
import { Sidebar } from './components/Sidebar';
import { TitleBar } from './components/TitleBar';
import { ToastProvider, useToasts } from './components/ui/Toasts';
import { useHistory } from './hooks/useHistory';
import { useSearch } from './hooks/useSearch';
import { api, errorText, EVENTS, on } from './lib/ipc';
import { hasMod, plural, snippet } from './lib/format';
import { DEFAULT_SETTINGS, type FilterCategory, type Settings, type Theme } from './types/clipboard';
import styles from './App.module.css';

const lightQuery = window.matchMedia('(prefers-color-scheme: light)');

function applyTheme(theme: Theme) {
  const resolved = theme === 'system' ? (lightQuery.matches ? 'light' : 'dark') : theme;
  document.documentElement.dataset.theme = resolved;
}

function hideWindow() {
  getCurrentWindow()
    .hide()
    .catch(() => {});
}

export default function App() {
  return (
    <ToastProvider>
      <Shell />
    </ToastProvider>
  );
}

function Shell() {
  const toasts = useToasts();
  const [filter, setFilter] = useState<FilterCategory>('all');
  const { query, debouncedQuery, setQuery } = useSearch();
  const [settings, setSettings] = useState<Settings>(DEFAULT_SETTINGS);
  const [dataPath, setDataPath] = useState('');
  const [paused, setPaused] = useState(false);
  const [maximized, setMaximized] = useState(false);
  const [dialog, setDialog] = useState<null | 'settings' | 'about'>(null);
  const [confirmClear, setConfirmClear] = useState<null | 'history' | 'everything'>(null);
  const [selectedId, setSelectedId] = useState<number | null>(null);

  const list = useRef<HistoryListHandle>(null);
  const search = useRef<HTMLInputElement>(null);
  const fresh = useRef<number | null>(null);
  const resetSelection = useRef(true);
  const followFocus = useRef(false);
  const lastIndex = useRef(0);
  const initialFocus = useRef(false);

  const history = useHistory(filter, debouncedQuery, (id) => {
    fresh.current = id;
  });
  const { entries, counts } = history;
  const selectedIndex = entries.findIndex((e) => e.id === selectedId);

  useEffect(() => {
    resetSelection.current = true;
  }, [filter, debouncedQuery]);

  useLayoutEffect(() => {
    if (entries.length === 0) {
      if (selectedId !== null) setSelectedId(null);
      return;
    }
    if (resetSelection.current) {
      resetSelection.current = false;
      lastIndex.current = 0;
      setSelectedId(entries[0].id);
      return;
    }
    if (selectedId === null || !entries.some((e) => e.id === selectedId)) {
      setSelectedId(entries[Math.min(lastIndex.current, entries.length - 1)].id);
    }
  }, [entries, selectedId]);

  useEffect(() => {
    if (selectedIndex >= 0) lastIndex.current = selectedIndex;
  }, [selectedIndex]);

  useLayoutEffect(() => {
    if (fresh.current !== null) {
      list.current?.dropIn(fresh.current);
      fresh.current = null;
    }
  }, [entries]);

  useEffect(() => {
    if (followFocus.current) {
      followFocus.current = false;
      list.current?.focusSelected();
    } else {
      list.current?.revealSelected();
    }
  }, [selectedId]);

  useEffect(() => {
    if (!initialFocus.current && history.status === 'ready' && selectedId !== null) {
      initialFocus.current = true;
      list.current?.focusSelected();
    }
  }, [history.status, selectedId]);

  useEffect(() => {
    applyTheme(settings.theme);
    try {
      localStorage.setItem('zcm.theme', settings.theme);
    } catch {
      return;
    }
    if (settings.theme !== 'system') return;
    const follow = () => applyTheme('system');
    lightQuery.addEventListener('change', follow);
    return () => lightQuery.removeEventListener('change', follow);
  }, [settings.theme]);

  useEffect(() => {
    api.settings().then(setSettings).catch(() => {});
    api.dataPath().then(setDataPath).catch(() => {});
    api.capturePaused().then(setPaused).catch(() => {});
    const offPaused = on<boolean>(EVENTS.paused, setPaused);
    const offSummoned = on<null>(EVENTS.summoned, () => {
      setDialog(null);
      setConfirmClear(null);
      resetSelection.current = true;
      setQuery('', true);
      void history.refresh().then(() => {
        followFocus.current = true;
        list.current?.focusSelected();
      });
    });
    const win = getCurrentWindow();
    let offResize: (() => void) | null = null;
    let stopped = false;
    const sync = () => {
      win
        .isMaximized()
        .then((m) => {
          setMaximized(m);
          document.documentElement.dataset.maximized = String(m);
        })
        .catch(() => {});
    };
    sync();
    win
      .onResized(sync)
      .then((f) => {
        if (stopped) f();
        else offResize = f;
      })
      .catch(() => {});
    return () => {
      stopped = true;
      offPaused();
      offSummoned();
      offResize?.();
    };
  }, []);

  const select = useCallback((id: number) => setSelectedId(id), []);

  const copy = useCallback(
    async (id: number, mayHide: boolean) => {
      try {
        await api.copy(id);
        list.current?.pulseCopy(id);
        if (settings.hide_on_enter && mayHide) {
          window.setTimeout(hideWindow, 160);
        } else {
          toasts.show({ title: 'Copied', tone: 'accent', icon: 'check' });
        }
      } catch (e) {
        toasts.show({ title: 'Could not copy that item', detail: errorText(e), tone: 'danger' });
      }
    },
    [settings.hide_on_enter, toasts],
  );

  const copyWithMouse = useCallback((id: number) => void copy(id, false), [copy]);

  const favourite = useCallback(
    async (id: number) => {
      try {
        const now = await api.toggleFavorite(id);
        history.setEntries((prev) =>
          filter === 'favorites' && !now
            ? prev.filter((e) => e.id !== id)
            : prev.map((e) => (e.id === id ? { ...e, is_favorite: now } : e)),
        );
        history.setCounts((c) => ({ ...c, favorites: Math.max(0, c.favorites + (now ? 1 : -1)) }));
      } catch (e) {
        toasts.show({ title: 'Could not change the favourite', detail: errorText(e), tone: 'danger' });
      }
    },
    [filter, history, toasts],
  );

  const remove = useCallback(
    async (id: number) => {
      const entry = entries.find((e) => e.id === id);
      const fromList = !!document.activeElement?.closest('[data-list-scroller]');
      try {
        await api.remove(id);
        if (fromList) followFocus.current = true;
        history.setEntries((prev) => prev.filter((e) => e.id !== id));
        void history.refresh();
        toasts.show({
          title: 'Deleted',
          detail: entry ? (entry.content_type === 'image' ? 'an image' : snippet(entry.preview, 36)) : undefined,
          icon: 'trash',
          undo: async () => {
            try {
              await api.restore([id]);
              await history.refresh();
              setSelectedId(id);
            } catch (e) {
              toasts.show({ title: 'Could not bring it back', detail: errorText(e), tone: 'danger' });
            }
          },
          onExpire: () => {
            api.purge([id]).catch(() => {});
          },
        });
      } catch (e) {
        toasts.show({ title: 'Could not delete that item', detail: errorText(e), tone: 'danger' });
      }
    },
    [entries, history, toasts],
  );

  const clear = useCallback(
    async (keepFavorites: boolean) => {
      try {
        const ids = await api.clear(keepFavorites);
        setConfirmClear(null);
        setDialog(null);
        await history.refresh();
        toasts.show({
          title: keepFavorites ? 'History cleared' : 'Everything cleared',
          detail: plural(ids.length, 'item', 'items'),
          icon: 'trash',
          undo: async () => {
            try {
              await api.restore(ids);
              await history.refresh();
            } catch (e) {
              toasts.show({ title: 'Could not bring your history back', detail: errorText(e), tone: 'danger' });
            }
          },
          onExpire: () => {
            api.purge(ids).catch(() => {});
          },
        });
      } catch (e) {
        toasts.show({ title: 'Could not clear your history', detail: errorText(e), tone: 'danger' });
      }
    },
    [history, toasts],
  );

  const saveSettings = useCallback(
    async (next: Settings) => {
      const saved = await api.saveSettings(next);
      setSettings(saved);
      toasts.show({ title: 'Settings saved', icon: 'check' });
    },
    [toasts],
  );

  const togglePause = useCallback(() => {
    const next = !paused;
    setPaused(next);
    api.setCapturePaused(next).catch((e) => {
      setPaused(!next);
      toasts.show({ title: 'Could not change capture', detail: errorText(e), tone: 'danger' });
    });
  }, [paused, toasts]);

  const move = useCallback(
    (delta: number | 'first' | 'last', focusRow: boolean) => {
      if (entries.length === 0) return;
      let i = selectedIndex < 0 ? 0 : selectedIndex;
      if (delta === 'first') i = 0;
      else if (delta === 'last') i = entries.length - 1;
      else i = Math.max(0, Math.min(entries.length - 1, i + delta));
      if (i >= entries.length - 8) void history.loadMore();
      followFocus.current = focusRow;
      setSelectedId(entries[i].id);
      if (focusRow && entries[i].id === selectedId) list.current?.focusSelected();
    },
    [entries, selectedIndex, selectedId, history],
  );

  const state = useRef({ dialog, confirmClear, query, selectedId, move, copy, remove, favourite });
  state.current = { dialog, confirmClear, query, selectedId, move, copy, remove, favourite };

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      const s = state.current;
      if (s.dialog || s.confirmClear || e.defaultPrevented) return;
      const target = e.target as HTMLElement;
      const inSearch = target === search.current;
      const inList = !!target.closest?.('[data-list-scroller]');
      const onButton = target.tagName === 'BUTTON';
      const mod = hasMod(e);
      const key = e.key;

      if (mod && key === ',') {
        e.preventDefault();
        setDialog('settings');
        return;
      }
      if (mod && key.toLowerCase() === 'f') {
        e.preventDefault();
        search.current?.focus();
        search.current?.select();
        return;
      }
      if (mod && key.toLowerCase() === 'z' && !inSearch) {
        if (toasts.undoLast()) e.preventDefault();
        return;
      }
      if (key === 'Escape') {
        e.preventDefault();
        if (s.query) {
          setQuery('', true);
          return;
        }
        if (inSearch) {
          list.current?.focusSelected();
          return;
        }
        hideWindow();
        return;
      }
      if (!inList && !inSearch) {
        if ((key === 'ArrowDown' || key === 'ArrowUp') && (target === document.body || target.dataset.listScroller !== undefined)) {
          e.preventDefault();
          s.move(0, true);
        }
        return;
      }
      if (onButton && (key === 'Enter' || key === ' ')) return;
      const id = s.selectedId;
      switch (key) {
        case 'ArrowDown':
        case 'ArrowUp':
          e.preventDefault();
          s.move(key === 'ArrowDown' ? 1 : -1, inList);
          return;
        case 'PageDown':
        case 'PageUp':
          e.preventDefault();
          s.move(key === 'PageDown' ? 10 : -10, inList);
          return;
        case 'Home':
        case 'End':
          if (!inList) return;
          e.preventDefault();
          s.move(key === 'Home' ? 'first' : 'last', true);
          return;
        case 'Enter':
          if (id === null) return;
          e.preventDefault();
          void s.copy(id, !e.shiftKey);
          return;
        case 'Delete':
          if (!inList || id === null) return;
          e.preventDefault();
          void s.remove(id);
          return;
      }
      if (mod && key.toLowerCase() === 'd' && id !== null) {
        e.preventDefault();
        void s.favourite(id);
        return;
      }
      if (mod && key.toLowerCase() === 'c' && id !== null && inList) {
        e.preventDefault();
        void s.copy(id, false);
        return;
      }
      if (inList && !mod && !e.altKey && (key.length === 1 || key === 'Backspace')) {
        e.preventDefault();
        const next = key === 'Backspace' ? s.query.slice(0, -1) : s.query + key;
        setQuery(next);
        search.current?.focus();
      }
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [setQuery, toasts]);

  const onSearchKey = useCallback((e: ReactKeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Tab' && !e.shiftKey && state.current.selectedId !== null) {
      e.preventDefault();
      list.current?.focusSelected();
    }
  }, []);

  const confirmCopy =
    confirmClear === 'history'
      ? {
          title: 'Clear history? Favourites stay.',
          description: `${plural(counts.all - counts.favorites, 'item', 'items')} will be removed. You can undo this for a few seconds.`,
          action: 'Clear history',
        }
      : {
          title: 'Clear everything, favourites too?',
          description: `${plural(counts.all, 'item', 'items')} will be removed, including ${plural(counts.favorites, 'favourite', 'favourites')}. You can undo this for a few seconds.`,
          action: 'Clear everything',
        };

  return (
    <div className={styles.root} data-maximized={maximized}>
      <TitleBar
        maximized={maximized}
        paused={paused}
        onResume={togglePause}
        onSettings={() => setDialog('settings')}
        onAbout={() => setDialog('about')}
      />
      <div className={styles.body}>
        <Sidebar
          active={filter}
          counts={counts}
          paused={paused}
          onChange={(f) => {
            setFilter(f);
          }}
          onTogglePause={togglePause}
        />
        <main className={styles.main}>
          <div className={styles.searchRow}>
            <SearchField
              ref={search}
              value={query}
              onChange={(v) => setQuery(v)}
              onKeyDown={onSearchKey}
              placeholder="Search, like invoice or github.com"
            />
          </div>
          <HistoryList
            ref={list}
            entries={entries}
            status={history.status}
            error={history.error}
            selectedId={selectedId}
            filter={filter}
            query={debouncedQuery}
            totalAll={counts.all}
            paused={paused}
            shortcut={settings.shortcut}
            hasMore={history.hasMore}
            onSelect={select}
            onCopy={copyWithMouse}
            onDelete={remove}
            onFavorite={favourite}
            onLoadMore={() => void history.loadMore()}
            onClearSearch={() => {
              setQuery('', true);
              search.current?.focus();
            }}
            onShowAll={() => setFilter('all')}
            onRetry={() => void history.reload('reset')}
            onResume={togglePause}
          />
          <KeyStrip
            shown={entries.length}
            total={counts.all}
            searching={!!debouncedQuery.trim()}
            more={history.hasMore}
            hasSelection={selectedId !== null}
            hideOnEnter={settings.hide_on_enter}
          />
        </main>
      </div>

      {dialog === 'settings' && (
        <SettingsDialog
          settings={settings}
          counts={counts}
          dataPath={dataPath}
          onPreviewTheme={applyTheme}
          onSave={saveSettings}
          onClose={() => setDialog(null)}
          onAskClear={(keep) => setConfirmClear(keep ? 'history' : 'everything')}
        />
      )}
      {dialog === 'about' && (
        <AboutDialog shortcut={settings.shortcut} dataPath={dataPath} onClose={() => setDialog(null)} />
      )}
      {confirmClear && (
        <ConfirmDialog
          title={confirmCopy.title}
          description={confirmCopy.description}
          action={confirmCopy.action}
          onConfirm={() => clear(confirmClear === 'history')}
          onClose={() => setConfirmClear(null)}
        />
      )}
    </div>
  );
}
