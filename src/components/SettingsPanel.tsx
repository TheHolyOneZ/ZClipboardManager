import { useEffect, useRef, useState } from 'react';
import { invoke } from '@tauri-apps/api/core';
import { AlertTriangle, Clipboard, Keyboard, Layers, Settings, Trash2, X } from 'lucide-react';
import type { Settings as SettingsType } from '../types/clipboard';
import styles from './SettingsPanel.module.css';

interface Props {
  onClose: () => void;
  onClearHistory: (keepFavorites: boolean) => Promise<void>;
}

type ConfirmState = 'idle' | 'confirm-soft' | 'confirm-hard';

function Toggle({ checked, onChange }: { checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <button
      role="switch"
      aria-checked={checked}
      className={`${styles.toggle} ${checked ? styles.toggleOn : ''}`}
      onClick={() => onChange(!checked)}
    >
      <span className={styles.toggleThumb} />
    </button>
  );
}

export function SettingsPanel({ onClose, onClearHistory }: Props) {
  const [settings, setSettings] = useState<SettingsType>({
    max_history: 500,
    shortcut: 'CommandOrControl+Shift+V',
    start_minimized: false,
    play_sound: false,
  });
  const [saved, setSaved] = useState(false);
  const [confirmClear, setConfirmClear] = useState<ConfirmState>('idle');
  const confirmTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    invoke<SettingsType>('get_settings').then(setSettings).catch(console.error);
    return () => { if (confirmTimer.current) clearTimeout(confirmTimer.current); };
  }, []);

  async function handleSave() {
    await invoke('save_settings', { settings });
    setSaved(true);
    setTimeout(() => setSaved(false), 1600);
  }

  function requestClear(hard: boolean) {
    const next: ConfirmState = hard ? 'confirm-hard' : 'confirm-soft';
    if (confirmClear === next) {

      setConfirmClear('idle');
      onClearHistory(!hard);
    } else {
      setConfirmClear(next);
      if (confirmTimer.current) clearTimeout(confirmTimer.current);
      confirmTimer.current = setTimeout(() => setConfirmClear('idle'), 3000);
    }
  }

  const historyPct = ((settings.max_history - 50) / (2000 - 50)) * 100;

  return (
    <div className={styles.overlay} onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className={styles.panel}>


        <div className={styles.header}>
          <div className={styles.headerIcon}>
            <Settings size={16} />
          </div>
          <h2 className={styles.headerTitle}>Settings</h2>
          <button className={styles.closeBtn} onClick={onClose} aria-label="Close settings">
            <X size={15} />
          </button>
        </div>

        <div className={styles.body}>


          <section className={styles.section}>
            <div className={styles.sectionLabel}>
              <Layers size={12} />
              <span>History</span>
            </div>

            <div className={styles.row}>
              <div className={styles.rowInfo}>
                <span className={styles.rowTitle}>Max items stored</span>
                <span className={styles.rowDesc}>Oldest items are pruned automatically</span>
              </div>
              <span className={styles.sliderValue}>{settings.max_history}</span>
            </div>
            <div className={styles.sliderTrackWrapper}>
              <div className={styles.sliderFill} style={{ width: `${historyPct}%` }} />
              <input
                type="range"
                className={styles.slider}
                min={50}
                max={2000}
                step={50}
                value={settings.max_history}
                onChange={(e) => setSettings({ ...settings, max_history: Number(e.target.value) })}
              />
            </div>
            <div className={styles.sliderTicks}>
              <span>50</span>
              <span>500</span>
              <span>1000</span>
              <span>2000</span>
            </div>
          </section>


          <section className={styles.section}>
            <div className={styles.sectionLabel}>
              <Keyboard size={12} />
              <span>Global Shortcut</span>
            </div>

            <div className={styles.row}>
              <div className={styles.rowInfo}>
                <span className={styles.rowTitle}>Toggle window</span>
                <span className={styles.rowDesc}>Works system-wide from any application</span>
              </div>
            </div>
            <input
              className={styles.shortcutInput}
              type="text"
              spellCheck={false}
              value={settings.shortcut}
              onChange={(e) => setSettings({ ...settings, shortcut: e.target.value })}
              placeholder="CommandOrControl+Shift+V"
            />
            <p className={styles.shortcutHint}>
              Use <kbd className={styles.kbd}>CommandOrControl</kbd> for Ctrl on Win/Linux and ⌘ on macOS.
            </p>
          </section>


          <section className={styles.section}>
            <div className={styles.sectionLabel}>
              <Clipboard size={12} />
              <span>Behaviour</span>
            </div>

            <div className={`${styles.row} ${styles.rowClickable}`} onClick={() => setSettings({ ...settings, start_minimized: !settings.start_minimized })}>
              <div className={styles.rowInfo}>
                <span className={styles.rowTitle}>Start minimized</span>
                <span className={styles.rowDesc}>Launch hidden in the system tray</span>
              </div>
              <Toggle
                checked={settings.start_minimized}
                onChange={(v) => setSettings({ ...settings, start_minimized: v })}
              />
            </div>

            <div className={`${styles.row} ${styles.rowClickable}`} onClick={() => setSettings({ ...settings, play_sound: !settings.play_sound })}>
              <div className={styles.rowInfo}>
                <span className={styles.rowTitle}>Sound on capture</span>
                <span className={styles.rowDesc}>Play a subtle click when an item is saved</span>
              </div>
              <Toggle
                checked={settings.play_sound}
                onChange={(v) => setSettings({ ...settings, play_sound: v })}
              />
            </div>
          </section>


          <section className={`${styles.section} ${styles.dangerSection}`}>
            <div className={`${styles.sectionLabel} ${styles.dangerLabel}`}>
              <AlertTriangle size={12} />
              <span>Danger Zone</span>
            </div>

            <div className={styles.dangerGrid}>
              <button
                className={`${styles.dangerBtn} ${confirmClear === 'confirm-soft' ? styles.dangerConfirm : ''}`}
                onClick={() => requestClear(false)}
              >
                <Trash2 size={13} />
                {confirmClear === 'confirm-soft' ? 'Confirm — click again' : 'Clear (keep favorites)'}
              </button>

              <button
                className={`${styles.dangerBtn} ${styles.dangerBtnHard} ${confirmClear === 'confirm-hard' ? styles.dangerConfirm : ''}`}
                onClick={() => requestClear(true)}
              >
                <Trash2 size={13} />
                {confirmClear === 'confirm-hard' ? 'Confirm — click again' : 'Clear everything'}
              </button>
            </div>
          </section>

        </div>


        <div className={styles.footer}>
          <button className={styles.cancelBtn} onClick={onClose}>Cancel</button>
          <button
            className={`${styles.saveBtn} ${saved ? styles.saveBtnOk : ''}`}
            onClick={handleSave}
          >
            {saved ? '✓ Saved' : 'Save changes'}
          </button>
        </div>

      </div>
    </div>
  );
}
