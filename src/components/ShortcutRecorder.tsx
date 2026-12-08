import { useEffect, useRef, useState, type KeyboardEvent as ReactKeyboardEvent } from 'react';
import { api } from '../lib/ipc';
import { recordShortcut } from '../lib/format';
import { DEFAULT_SETTINGS } from '../types/clipboard';
import { Button, Keys } from './ui';
import styles from './SettingsDialog.module.css';

interface Props {
  value: string;
  onChange: (accelerator: string) => void;
  error: string;
  onError: (message: string) => void;
}

export function ShortcutRecorder({ value, onChange, error, onError }: Props) {
  const [recording, setRecording] = useState(false);
  const box = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!recording) return;
    api.suspendShortcut(true).catch(() => {});
    return () => {
      api.suspendShortcut(false).catch(() => {});
    };
  }, [recording]);

  function stop() {
    setRecording(false);
    box.current?.focus();
  }

  function onKeyDown(e: ReactKeyboardEvent) {
    if (!recording) return;
    if (e.key === 'Tab' && !e.ctrlKey && !e.altKey && !e.metaKey) {
      setRecording(false);
      return;
    }
    e.preventDefault();
    e.stopPropagation();
    if (e.key === 'Escape' && !e.ctrlKey && !e.altKey && !e.shiftKey && !e.metaKey) {
      onError('');
      stop();
      return;
    }
    const result = recordShortcut(e.nativeEvent);
    if (result.kind === 'pending') return;
    if (result.kind === 'invalid') {
      onError(result.reason);
      return;
    }
    onError('');
    onChange(result.accelerator);
    stop();
  }

  return (
    <div className={styles.recorder}>
      <button
        ref={box}
        type="button"
        className={styles.recordBox}
        data-recording={recording}
        data-invalid={!!error}
        aria-label={recording ? 'Press the new shortcut, or Esc to cancel' : 'Change the shortcut'}
        onClick={() => {
          onError('');
          setRecording(true);
        }}
        onKeyDown={onKeyDown}
        onBlur={() => setRecording(false)}
      >
        {recording ? <span className={styles.recordPrompt}>Press the keys</span> : <Keys combo={value} />}
      </button>
      {recording ? (
        <Button size="sm" variant="quiet" keys="Escape" onMouseDown={(e) => e.preventDefault()} onClick={stop}>
          Cancel
        </Button>
      ) : (
        value !== DEFAULT_SETTINGS.shortcut && (
          <Button size="sm" variant="quiet" onClick={() => onChange(DEFAULT_SETTINGS.shortcut)}>
            Reset
          </Button>
        )
      )}
    </div>
  );
}
