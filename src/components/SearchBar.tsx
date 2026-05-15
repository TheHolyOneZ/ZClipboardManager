import { Search, X } from 'lucide-react';
import styles from './SearchBar.module.css';

interface SearchBarProps {
  value: string;
  onChange: (v: string) => void;
  onClear: () => void;
}

export function SearchBar({ value, onChange, onClear }: SearchBarProps) {
  return (
    <div className={styles.wrapper}>
      <Search size={14} className={styles.icon} />
      <input
        className={`glass-input ${styles.input}`}
        type="text"
        placeholder="Search clipboard history…"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        spellCheck={false}
      />
      {value && (
        <button className={styles.clear} onClick={onClear} title="Clear search">
          <X size={13} />
        </button>
      )}
    </div>
  );
}
