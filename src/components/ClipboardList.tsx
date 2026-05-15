import { Clipboard } from 'lucide-react';
import type { ClipboardItem } from '../types/clipboard';
import { ClipboardCard } from './ClipboardCard';
import styles from './ClipboardList.module.css';

interface Props {
  items: ClipboardItem[];
  loading: boolean;
  onCopy: (id: number) => Promise<void>;
  onDelete: (id: number) => Promise<void>;
  onToggleFavorite: (id: number) => Promise<void>;
}

export function ClipboardList({ items, loading, onCopy, onDelete, onToggleFavorite }: Props) {
  if (loading) {
    return (
      <div className={styles.empty}>
        <div className={styles.spinner} />
      </div>
    );
  }

  if (items.length === 0) {
    return (
      <div className={styles.empty}>
        <Clipboard size={32} color="var(--text-muted)" strokeWidth={1.5} />
        <p className={styles.emptyText}>Nothing here yet</p>
        <p className={styles.emptyHint}>Copy something to get started</p>
      </div>
    );
  }

  return (
    <div className={styles.list}>
      {items.map((item) => (
        <ClipboardCard
          key={item.id}
          item={item}
          onCopy={onCopy}
          onDelete={onDelete}
          onToggleFavorite={onToggleFavorite}
        />
      ))}
    </div>
  );
}
