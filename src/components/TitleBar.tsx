import { getCurrentWindow } from '@tauri-apps/api/window';
import { Info, Settings } from 'lucide-react';
import { isMac, modKey } from '../lib/format';
import { IconButton, SpikeMark } from './ui';
import styles from './TitleBar.module.css';

interface TitleBarProps {
  maximized: boolean;
  paused: boolean;
  onResume: () => void;
  onSettings: () => void;
  onAbout: () => void;
}

const win = () => getCurrentWindow();

function WindowButtons({ maximized }: { maximized: boolean }) {
  return (
    <div className={styles.winButtons}>
      <button
        type="button"
        className={styles.winBtn}
        aria-label="Minimise"
        data-tip="Minimise"
        data-tip-side="end"
        onClick={() => win().minimize()}
      >
        <svg width="10" height="10" viewBox="0 0 10 10" aria-hidden>
          <path d="M0.5 5.5h9" stroke="currentColor" strokeWidth="1.1" />
        </svg>
      </button>
      <button
        type="button"
        className={styles.winBtn}
        aria-label={maximized ? 'Restore' : 'Maximise'}
        data-tip={maximized ? 'Restore' : 'Maximise'}
        data-tip-side="end"
        onClick={() => win().toggleMaximize()}
      >
        {maximized ? (
          <svg width="10" height="10" viewBox="0 0 10 10" fill="none" aria-hidden>
            <path d="M2.5 2.5V0.55h7v7H7.5" stroke="currentColor" strokeWidth="1.1" />
            <rect x="0.55" y="2.55" width="6.9" height="6.9" stroke="currentColor" strokeWidth="1.1" />
          </svg>
        ) : (
          <svg width="10" height="10" viewBox="0 0 10 10" fill="none" aria-hidden>
            <rect x="0.55" y="0.55" width="8.9" height="8.9" stroke="currentColor" strokeWidth="1.1" />
          </svg>
        )}
      </button>
      <button
        type="button"
        className={`${styles.winBtn} ${styles.close}`}
        aria-label="Hide to tray"
        data-tip="Hide. Capture keeps running"
        data-tip-side="end"
        onClick={() => win().hide()}
      >
        <svg width="10" height="10" viewBox="0 0 10 10" aria-hidden>
          <path d="M0.75 0.75l8.5 8.5M9.25 0.75l-8.5 8.5" stroke="currentColor" strokeWidth="1.1" />
        </svg>
      </button>
    </div>
  );
}

function MacLights() {
  return (
    <div className={styles.lights}>
      <button type="button" className={`${styles.light} ${styles.lightClose}`} aria-label="Hide to tray" onClick={() => win().hide()} />
      <button type="button" className={`${styles.light} ${styles.lightMin}`} aria-label="Minimise" onClick={() => win().minimize()} />
      <button type="button" className={`${styles.light} ${styles.lightMax}`} aria-label="Maximise" onClick={() => win().toggleMaximize()} />
    </div>
  );
}

export function TitleBar({ maximized, paused, onResume, onSettings, onAbout }: TitleBarProps) {
  return (
    <header className={`${styles.bar} ${isMac ? styles.mac : ''}`} data-tauri-drag-region="deep">
      {isMac && <MacLights />}
      <div className={styles.brand}>
        <SpikeMark size={16} className={styles.mark} />
        <span className={styles.name}>Clipboard Manager</span>
      </div>
      <div className={styles.end}>
        {paused && (
          <button type="button" className={styles.paused} onClick={onResume} data-tip="Start saving what you copy again">
            <span className={styles.pausedDot} aria-hidden />
            Capture paused
            <span className={styles.pausedAction}>Resume</span>
          </button>
        )}
        <IconButton label="About" tip="About" onClick={onAbout}>
          <Info size={15} strokeWidth={1.75} />
        </IconButton>
        <IconButton label="Settings" tip={`Settings  ${modKey}+,`} tipSide="end" onClick={onSettings}>
          <Settings size={15} strokeWidth={1.75} />
        </IconButton>
        {!isMac && (
          <>
            <span className={styles.divider} aria-hidden />
            <WindowButtons maximized={maximized} />
          </>
        )}
      </div>
    </header>
  );
}
