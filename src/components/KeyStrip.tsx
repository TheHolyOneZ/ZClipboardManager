import { Keys } from './ui';
import { plural } from '../lib/format';
import styles from './KeyStrip.module.css';

interface KeyStripProps {
  shown: number;
  total: number;
  searching: boolean;
  more: boolean;
  hasSelection: boolean;
  hideOnEnter: boolean;
}

export function KeyStrip({ shown, total, searching, more, hasSelection, hideOnEnter }: KeyStripProps) {
  return (
    <footer className={styles.strip} aria-label="Keyboard shortcuts">
      {hasSelection && (
        <ul className={styles.hints}>
          <li>
            <Keys combo="Enter" />
            {hideOnEnter ? 'Copy and hide' : 'Copy'}
          </li>
          <li className={styles.optional}>
            <Keys combo="ArrowUp+ArrowDown" />
            Move
          </li>
          <li className={styles.optional}>
            <Keys combo="Delete" />
            Delete
          </li>
          <li className={styles.optional2}>
            <Keys combo="CommandOrControl+D" />
            Favourite
          </li>
          <li className={styles.optional3}>
            <Keys combo="Escape" />
            Hide
          </li>
        </ul>
      )}
      <span className={`${styles.count} num`}>
        {searching
          ? `${shown.toLocaleString()}${more ? '+' : ''} ${shown === 1 && !more ? 'match' : 'matches'}`
          : plural(total, 'item', 'items')}
      </span>
    </footer>
  );
}
