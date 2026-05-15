import { Clipboard, Code, FileText, Globe, Image, Star } from 'lucide-react';
import type { FilterCategory } from '../types/clipboard';
import styles from './Sidebar.module.css';

const CATEGORIES: { id: FilterCategory; label: string; icon: React.ReactNode }[] = [
  { id: 'all',   label: 'All Items', icon: <Clipboard size={15} /> },
  { id: 'text',  label: 'Text',      icon: <FileText size={15} /> },
  { id: 'image', label: 'Images',    icon: <Image size={15} /> },
  { id: 'url',   label: 'URLs',      icon: <Globe size={15} /> },
  { id: 'code',  label: 'Code',      icon: <Code size={15} /> },
  { id: 'html',  label: 'HTML',      icon: <FileText size={15} /> },
  { id: 'favorites', label: 'Favorites', icon: <Star size={15} /> },
];

interface SidebarProps {
  active: FilterCategory;
  onChange: (cat: FilterCategory) => void;
  counts: Partial<Record<FilterCategory, number>>;
}

export function Sidebar({ active, onChange, counts }: SidebarProps) {
  return (
    <aside className={styles.sidebar}>
      <nav className={styles.nav}>
        {CATEGORIES.map((cat) => (
          <button
            key={cat.id}
            className={`${styles.item} ${active === cat.id ? styles.active : ''}`}
            onClick={() => onChange(cat.id)}
          >
            <span className={styles.icon}>{cat.icon}</span>
            <span className={styles.label}>{cat.label}</span>
            {counts[cat.id] !== undefined && counts[cat.id]! > 0 && (
              <span className={styles.count}>{counts[cat.id]}</span>
            )}
          </button>
        ))}
      </nav>
    </aside>
  );
}
