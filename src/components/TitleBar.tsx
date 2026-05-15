import { getCurrentWindow } from '@tauri-apps/api/window';
import { Clipboard } from 'lucide-react';
import styles from './TitleBar.module.css';

interface TitleBarProps {
  onSettingsClick: () => void;
  onAboutClick: () => void;
}

function usePlatform(): 'mac' | 'windows' | 'linux' {
  const ua = navigator.userAgent;
  if (ua.includes('Mac OS') || ua.includes('Macintosh')) return 'mac';
  if (ua.includes('Windows')) return 'windows';
  return 'linux';
}

const SettingsIcon = () => (
  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <circle cx="12" cy="12" r="3"/>
    <path d="M12 1v2M12 21v2M4.22 4.22l1.42 1.42M18.36 18.36l1.42 1.42M1 12h2M21 12h2M4.22 19.78l1.42-1.42M18.36 5.64l1.42-1.42"/>
  </svg>
);

const InfoIcon = () => (
  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <circle cx="12" cy="12" r="10"/>
    <line x1="12" y1="16" x2="12" y2="12"/>
    <line x1="12" y1="8" x2="12.01" y2="8"/>
  </svg>
);

export function TitleBar({ onSettingsClick, onAboutClick }: TitleBarProps) {
  const win = getCurrentWindow();
  const platform = usePlatform();
  const isMac = platform === 'mac';

  const trafficLights = (
    <div className={styles.trafficLights}>
      <button
        className={`${styles.dot} ${styles.close}`}
        onClick={() => win.hide()}
        title="Hide to tray"
      />
      <button
        className={`${styles.dot} ${styles.minimize}`}
        onClick={() => win.minimize()}
        title="Minimize"
      />
      <button
        className={`${styles.dot} ${styles.maximize}`}
        onClick={() => win.toggleMaximize()}
        title="Maximize"
      />
    </div>
  );

  const winControls = (
    <div className={styles.winControls}>
      <button className={`${styles.winBtn} ${styles.winMin}`} onClick={() => win.minimize()} title="Minimize">
        <svg width="10" height="2" viewBox="0 0 10 2"><line x1="0" y1="1" x2="10" y2="1" stroke="currentColor" strokeWidth="1.5"/></svg>
      </button>
      <button className={`${styles.winBtn} ${styles.winMax}`} onClick={() => win.toggleMaximize()} title="Maximize">
        <svg width="10" height="10" viewBox="0 0 10 10"><rect x="1" y="1" width="8" height="8" stroke="currentColor" strokeWidth="1.5" fill="none"/></svg>
      </button>
      <button className={`${styles.winBtn} ${styles.winClose}`} onClick={() => win.hide()} title="Hide to tray">
        <svg width="10" height="10" viewBox="0 0 10 10"><line x1="1" y1="1" x2="9" y2="9" stroke="currentColor" strokeWidth="1.5"/><line x1="9" y1="1" x2="1" y2="9" stroke="currentColor" strokeWidth="1.5"/></svg>
      </button>
    </div>
  );

  if (isMac) {
    return (
      <div className={`${styles.titleBar} ${styles.mac}`} data-tauri-drag-region>
        {trafficLights}
        <div className={styles.macTitle} data-tauri-drag-region>
          <Clipboard size={14} color="var(--accent)" strokeWidth={2} />
          <span>Clipboard Manager</span>
        </div>
        <div className={styles.macActions}>
          <button className={styles.settingsBtn} onClick={onAboutClick} title="About">
            <InfoIcon />
          </button>
          <button className={styles.settingsBtn} onClick={onSettingsClick} title="Settings">
            <SettingsIcon />
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className={`${styles.titleBar} ${styles.win}`} data-tauri-drag-region>
      <div className={styles.winLeft} data-tauri-drag-region>
        <Clipboard size={15} color="var(--accent)" strokeWidth={2} />
        <span className={styles.title}>Clipboard Manager</span>
      </div>
      <div className={styles.winRight}>
        <button className={styles.settingsBtn} onClick={onAboutClick} title="About">
          <InfoIcon />
        </button>
        <button className={styles.settingsBtn} onClick={onSettingsClick} title="Settings">
          <SettingsIcon />
        </button>
        {winControls}
      </div>
    </div>
  );
}
