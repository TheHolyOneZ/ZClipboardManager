import { forwardRef, type KeyboardEvent as ReactKeyboardEvent } from 'react';
import { Search, X } from 'lucide-react';
import { Keys } from './ui';
import styles from './SearchField.module.css';

interface SearchFieldProps {
  value: string;
  onChange: (v: string) => void;
  onKeyDown: (e: ReactKeyboardEvent<HTMLInputElement>) => void;
  placeholder: string;
}

export const SearchField = forwardRef<HTMLInputElement, SearchFieldProps>(function SearchField(
  { value, onChange, onKeyDown, placeholder },
  ref,
) {
  return (
    <div className={styles.field}>
      <Search size={14} strokeWidth={1.75} className={styles.icon} aria-hidden />
      <input
        ref={ref}
        className={styles.input}
        type="text"
        role="searchbox"
        aria-label="Search your history"
        placeholder={placeholder}
        value={value}
        spellCheck={false}
        autoComplete="off"
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={onKeyDown}
      />
      {value ? (
        <button
          type="button"
          className={styles.clear}
          aria-label="Clear search"
          data-tip="Clear  Esc"
          data-tip-side="end"
          onClick={() => onChange('')}
        >
          <X size={13} strokeWidth={1.75} />
        </button>
      ) : (
        <Keys combo="CommandOrControl+F" className={styles.hint} />
      )}
    </div>
  );
});
