import { useEffect, useState } from 'react';
import { getVersion } from '@tauri-apps/api/app';
import { openUrl } from '@tauri-apps/plugin-opener';
import { ExternalLink } from 'lucide-react';
import { Button, Dialog, Keys, SpikeMark } from './ui';
import styles from './AboutDialog.module.css';

const LINKS = [
  { label: 'Source code', href: 'https://github.com/TheHolyOneZ/ZClipboardManager' },
  { label: 'Website', href: 'https://zsync.eu/clipboardmanager/' },
  { label: 'TheHolyOneZ on GitHub', href: 'https://github.com/TheHolyOneZ' },
];

export function AboutDialog({ shortcut, dataPath, onClose }: { shortcut: string; dataPath: string; onClose: () => void }) {
  const [version, setVersion] = useState('');

  useEffect(() => {
    getVersion()
      .then(setVersion)
      .catch(() => setVersion(''));
  }, []);

  const keys: [string, string][] = [
    [shortcut, 'Show or hide this window'],
    ['ArrowUp+ArrowDown', 'Move through your history'],
    ['Enter', 'Copy the selected item'],
    ['Shift+Enter', 'Copy and keep the window open, when hiding is on'],
    ['Delete', 'Delete, with undo'],
    ['CommandOrControl+D', 'Favourite or unfavourite'],
    ['CommandOrControl+F', 'Search, or just start typing'],
    ['CommandOrControl+Z', 'Undo the last delete or clear'],
    ['Escape', 'Clear the search, then hide'],
  ];

  return (
    <Dialog
      title={
        <span className={styles.title}>
          <span className={styles.icon} aria-hidden>
            <SpikeMark size={22} />
          </span>
          <span>
            Clipboard Manager
            {version && <span className={`${styles.version} mono`}>Version {version}</span>}
          </span>
        </span>
      }
      onClose={onClose}
      footer={
        <Button variant="secondary" onClick={onClose} data-autofocus>
          Close
        </Button>
      }
    >
      <p className={styles.lead}>Keeps what you copy, so you can find it and paste it again later.</p>

      <section className={styles.block} aria-labelledby="about-data">
        <h3 id="about-data" className={styles.heading}>
          Your data
        </h3>
        <p className={styles.text}>
          Your history stays on this computer and is saved as plain text in{' '}
          <span className={`${styles.path} mono selectable`}>{dataPath}</span>. Nothing is sent anywhere. Items that a
          password manager marks as secret are not saved, and you can pause capture from the tray or the sidebar.
        </p>
      </section>

      <section className={styles.block} aria-labelledby="about-keys">
        <h3 id="about-keys" className={styles.heading}>
          Keyboard
        </h3>
        <dl className={styles.keys}>
          {keys.map(([combo, what]) => (
            <div key={what} className={styles.keyRow}>
              <dt>{what}</dt>
              <dd>
                <Keys combo={combo} />
              </dd>
            </div>
          ))}
        </dl>
      </section>

      <section className={styles.block} aria-labelledby="about-made">
        <h3 id="about-made" className={styles.heading}>
          Made by TheHolyOneZ
        </h3>
        <ul className={styles.links}>
          {LINKS.map((l) => (
            <li key={l.href}>
              <a
                href={l.href}
                className={styles.link}
                onClick={(e) => {
                  e.preventDefault();
                  openUrl(l.href).catch(() => {});
                }}
              >
                {l.label}
                <ExternalLink size={12} strokeWidth={1.75} aria-hidden />
              </a>
            </li>
          ))}
        </ul>
        <p className={styles.licence}>Free software under the GPL-3.0 licence.</p>
      </section>
    </Dialog>
  );
}
