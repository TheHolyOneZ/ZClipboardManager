import { useMemo, useState } from 'react';
import { AboutPanel } from './components/AboutPanel';
import { ClipboardList } from './components/ClipboardList';
import { SearchBar } from './components/SearchBar';
import { SettingsPanel } from './components/SettingsPanel';
import { Sidebar } from './components/Sidebar';
import { TitleBar } from './components/TitleBar';
import { useClipboardHistory } from './hooks/useClipboardHistory';
import { useSearch } from './hooks/useSearch';
import type { FilterCategory } from './types/clipboard';
import styles from './App.module.css';

export default function App() {
  const [filter, setFilter] = useState<FilterCategory>('all');
  const [showSettings, setShowSettings] = useState(false);
  const [showAbout, setShowAbout] = useState(false);
  const { query, debouncedQuery, setQuery } = useSearch();

  const { items, loading, deleteItem, toggleFavorite, copyItem, clearHistory } =
    useClipboardHistory(filter, debouncedQuery);

  const counts = useMemo(() => {
    return {
      all: items.length,
      text: items.filter((i) => i.content_type === 'text').length,
      image: items.filter((i) => i.content_type === 'image').length,
      url: items.filter((i) => i.content_type === 'url').length,
      code: items.filter((i) => i.content_type === 'code').length,
      html: items.filter((i) => i.content_type === 'html').length,
      favorites: items.filter((i) => i.is_favorite).length,
    } as Partial<Record<FilterCategory, number>>;
  }, [items]);

  return (
    <div className={styles.root}>
      <TitleBar onSettingsClick={() => setShowSettings(true)} onAboutClick={() => setShowAbout(true)} />

      <div className={styles.body}>
        <Sidebar active={filter} onChange={setFilter} counts={counts} />

        <main className={styles.main}>
          <div className={styles.searchRow}>
            <SearchBar
              value={query}
              onChange={setQuery}
              onClear={() => setQuery('')}
            />
          </div>

          <div className={styles.listWrapper}>
            <ClipboardList
              items={items}
              loading={loading}
              onCopy={copyItem}
              onDelete={deleteItem}
              onToggleFavorite={toggleFavorite}
            />
          </div>
        </main>
      </div>

      {showSettings && (
        <SettingsPanel
          onClose={() => setShowSettings(false)}
          onClearHistory={async (keepFavorites) => {
            await clearHistory(keepFavorites);
            setShowSettings(false);
          }}
        />
      )}

      {showAbout && <AboutPanel onClose={() => setShowAbout(false)} />}
    </div>
  );
}
