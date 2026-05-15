import { openUrl } from '@tauri-apps/plugin-opener';
import { X, Globe, ExternalLink } from 'lucide-react';
import styles from './AboutPanel.module.css';
import appIcon from '../assets/base.png';

const GithubIcon = () => (
  <svg width="13" height="13" viewBox="0 0 24 24" fill="currentColor">
    <path d="M12 0C5.37 0 0 5.37 0 12c0 5.31 3.435 9.795 8.205 11.385.6.105.825-.255.825-.57 0-.285-.015-1.23-.015-2.235-3.015.555-3.795-.735-4.035-1.41-.135-.345-.72-1.41-1.23-1.695-.42-.225-1.02-.78-.015-.795.945-.015 1.62.87 1.845 1.23 1.08 1.815 2.805 1.305 3.495.99.105-.78.42-1.305.765-1.605-2.67-.3-5.46-1.335-5.46-5.925 0-1.305.465-2.385 1.23-3.225-.12-.3-.54-1.53.12-3.18 0 0 1.005-.315 3.3 1.23.96-.27 1.98-.405 3-.405s2.04.135 3 .405c2.295-1.56 3.3-1.23 3.3-1.23.66 1.65.24 2.88.12 3.18.765.84 1.23 1.905 1.23 3.225 0 4.605-2.805 5.625-5.475 5.925.435.375.81 1.095.81 2.22 0 1.605-.015 2.895-.015 3.3 0 .315.225.69.825.57A12.02 12.02 0 0 0 24 12c0-6.63-5.37-12-12-12z"/>
  </svg>
);

interface Props {
  onClose: () => void;
}

const TECH = [
  { name: 'Tauri v2', desc: 'Native shell & IPC' },
  { name: 'Rust', desc: 'Backend & clipboard monitor' },
  { name: 'React 19', desc: 'UI framework' },
  { name: 'TypeScript', desc: 'Type-safe frontend' },
  { name: 'SQLite', desc: 'Local history storage' },
  { name: 'arboard', desc: 'Cross-platform clipboard API' },
];

function link(url: string) {
  return (e: React.MouseEvent) => {
    e.preventDefault();
    openUrl(url).catch(console.error);
  };
}

export function AboutPanel({ onClose }: Props) {
  return (
    <div className={styles.overlay} onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className={styles.panel}>
        <div className={styles.header}>
          <span className={styles.headerTitle}>About</span>
          <button className={styles.closeBtn} onClick={onClose} aria-label="Close">
            <X size={15} />
          </button>
        </div>

        <div className={styles.body}>
          <div className={styles.hero}>
            <img src={appIcon} alt="Clipboard Manager" className={styles.icon} />
            <div className={styles.heroText}>
              <h1 className={styles.appName}>Clipboard Manager</h1>
              <span className={styles.version}>v1.0.0</span>
            </div>
          </div>

          <p className={styles.desc}>
            A modern, cross-platform clipboard history manager. Captures everything you copy —
            text, URLs, code, images — and surfaces it instantly with a global shortcut.
            All data stays local. No cloud, no accounts.
          </p>

          <div className={styles.authorBlock}>
            <span className={styles.sectionLabel}>Made by</span>
            <div className={styles.authorRow}>
              <span className={styles.authorName}>TheHolyOneZ</span>
              <div className={styles.authorLinks}>
                <a href="#" className={styles.link} onClick={link('https://github.com/TheHolyOneZ')}>
                  <GithubIcon />
                  GitHub
                </a>
                <a href="#" className={styles.link} onClick={link('https://zsync.eu')}>
                  <Globe size={13} />
                  zsync.eu
                </a>
                <a href="#" className={styles.link} onClick={link('https://github.com/TheHolyOneZ/ZClipboardManager')}>
                  <ExternalLink size={13} />
                  Source
                </a>
              </div>
            </div>
          </div>

          <div className={styles.techBlock}>
            <span className={styles.sectionLabel}>Tech stack</span>
            <div className={styles.techGrid}>
              {TECH.map((t) => (
                <div key={t.name} className={styles.techItem}>
                  <span className={styles.techName}>{t.name}</span>
                  <span className={styles.techDesc}>{t.desc}</span>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className={styles.footer}>
          <span className={styles.license}>GPL-3.0 · TheHolyOneZ</span>
          <a href="#" className={styles.websiteBtn} onClick={link('https://zsync.eu/clipboardmanager/')}>
            <Globe size={12} />
            zsync.eu/clipboardmanager
          </a>
        </div>
      </div>
    </div>
  );
}
