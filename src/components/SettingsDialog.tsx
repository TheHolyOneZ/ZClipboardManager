import { useState, type ReactNode } from 'react';
import type { Counts, Settings, Theme } from '../types/clipboard';
import { errorText } from '../lib/ipc';
import { plural } from '../lib/format';
import { Button, Dialog, Segmented, Switch } from './ui';
import { ShortcutRecorder } from './ShortcutRecorder';
import styles from './SettingsDialog.module.css';

interface Props {
  settings: Settings;
  counts: Counts;
  dataPath: string;
  onPreviewTheme: (theme: Theme) => void;
  onSave: (next: Settings) => Promise<void>;
  onClose: () => void;
  onAskClear: (keepFavorites: boolean) => void;
}

const MIN = 50;
const MAX = 2000;

function Row({
  title,
  hint,
  control,
  htmlFor,
  stack,
}: {
  title: string;
  hint: ReactNode;
  control: ReactNode;
  htmlFor?: string;
  stack?: boolean;
}) {
  return (
    <div className={`${styles.row} ${stack ? styles.rowStack : ''}`}>
      <div className={styles.rowText}>
        <label className={styles.rowTitle} htmlFor={htmlFor}>
          {title}
        </label>
        <p className={styles.rowHint}>{hint}</p>
      </div>
      <div className={styles.rowControl}>{control}</div>
    </div>
  );
}

export function SettingsDialog({ settings, counts, dataPath, onPreviewTheme, onSave, onClose, onAskClear }: Props) {
  const [draft, setDraft] = useState<Settings>(settings);
  const [shortcutError, setShortcutError] = useState('');
  const [saving, setSaving] = useState(false);
  const pct = ((draft.max_history - MIN) / (MAX - MIN)) * 100;
  const changed = JSON.stringify(draft) !== JSON.stringify(settings);

  function patch(p: Partial<Settings>) {
    setDraft((d) => ({ ...d, ...p }));
  }

  function cancel() {
    onPreviewTheme(settings.theme);
    onClose();
  }

  async function save() {
    setSaving(true);
    try {
      await onSave(draft);
      onClose();
    } catch (e) {
      setShortcutError(errorText(e));
    } finally {
      setSaving(false);
    }
  }

  const nonFavourites = counts.all - counts.favorites;

  return (
    <Dialog
      title="Settings"
      description="Changes apply when you save."
      onClose={cancel}
      footNote={changed ? 'Unsaved changes' : undefined}
      footer={
        <>
          <Button variant="quiet" onClick={cancel}>
            Cancel
          </Button>
          <Button variant="primary" keys="CommandOrControl+Enter" disabled={saving} onClick={save} data-save>
            Save
          </Button>
        </>
      }
    >
      <div
        className={styles.sections}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
            e.preventDefault();
            void save();
          }
        }}
      >
        <section className={styles.section} aria-labelledby="set-history">
          <h3 id="set-history" className={styles.heading}>
            History
          </h3>
          <Row
            title="Keep up to"
            htmlFor="max-history"
            stack
            hint="Older items drop off once you go past this. Favourites always stay."
            control={
              <div className={styles.slider}>
                <div className={styles.sliderTrack}>
                  <span className={styles.sliderFill} style={{ width: `${pct}%` }} />
                  <input
                    id="max-history"
                    type="range"
                    min={MIN}
                    max={MAX}
                    step={50}
                    value={draft.max_history}
                    aria-valuetext={`${draft.max_history} items`}
                    onChange={(e) => patch({ max_history: Number(e.target.value) })}
                  />
                </div>
                <output className={`${styles.sliderValue} mono`} htmlFor="max-history">
                  {draft.max_history.toLocaleString()} items
                </output>
              </div>
            }
          />
        </section>

        <section className={styles.section} aria-labelledby="set-shortcut">
          <h3 id="set-shortcut" className={styles.heading}>
            Shortcut
          </h3>
          <Row
            title="Show and hide this window"
            hint={
              shortcutError ? (
                <span className={styles.error} role="alert">
                  {shortcutError}
                </span>
              ) : (
                'Works from any app. Click the keys to record new ones.'
              )
            }
            control={
              <ShortcutRecorder
                value={draft.shortcut}
                onChange={(shortcut) => patch({ shortcut })}
                error={shortcutError}
                onError={setShortcutError}
              />
            }
          />
        </section>

        <section className={styles.section} aria-labelledby="set-behaviour">
          <h3 id="set-behaviour" className={styles.heading}>
            Behaviour
          </h3>
          <Row
            title="Hide after copying with Enter"
            htmlFor="hide-on-enter"
            hint="Enter copies and hides the window, handy if you open it with the shortcut. Shift+Enter, double-click and the copy button always keep it open. On Wayland the shortcut may not bring it back, so use the tray icon."
            control={
              <Switch
                id="hide-on-enter"
                label="Hide after copying with Enter"
                checked={draft.hide_on_enter}
                onChange={(v) => patch({ hide_on_enter: v })}
              />
            }
          />
          <Row
            title="Start hidden"
            htmlFor="start-hidden"
            hint="The app starts in the tray without opening this window. Bring it up with the shortcut."
            control={
              <Switch
                id="start-hidden"
                label="Start hidden"
                checked={draft.start_minimized}
                onChange={(v) => patch({ start_minimized: v })}
              />
            }
          />
        </section>

        <section className={styles.section} aria-labelledby="set-look">
          <h3 id="set-look" className={styles.heading}>
            Appearance
          </h3>
          <Row
            title="Theme"
            hint="System follows your desktop's light or dark setting."
            control={
              <Segmented<Theme>
                label="Theme"
                value={draft.theme}
                options={[
                  { value: 'system', label: 'System' },
                  { value: 'light', label: 'Light' },
                  { value: 'dark', label: 'Dark' },
                ]}
                onChange={(theme) => {
                  patch({ theme });
                  onPreviewTheme(theme);
                }}
              />
            }
          />
        </section>

        <section className={styles.section} aria-labelledby="set-data">
          <h3 id="set-data" className={styles.heading}>
            Your data
          </h3>
          <p className={styles.note}>
            History is saved on this computer as plain text in{' '}
            <span className={`${styles.path} mono selectable`}>{dataPath || 'the app data folder'}</span>. Items that a
            password manager marks as secret are not saved.
          </p>
          <Row
            title="Clear history"
            hint={
              nonFavourites > 0
                ? `Removes ${plural(nonFavourites, 'item', 'items')}. Favourites stay.`
                : 'Nothing to clear apart from favourites.'
            }
            control={
              <Button variant="danger" size="sm" disabled={nonFavourites === 0} onClick={() => onAskClear(true)}>
                Clear history…
              </Button>
            }
          />
          <Row
            title="Clear everything"
            hint="Removes favourites too."
            control={
              <Button variant="danger" size="sm" disabled={counts.all === 0} onClick={() => onAskClear(false)}>
                Clear everything…
              </Button>
            }
          />
        </section>
      </div>
    </Dialog>
  );
}
