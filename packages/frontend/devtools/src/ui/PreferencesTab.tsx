// The preferences of the panel (RFC-0019, section 6), kept in this browser:
// the theme, where the panel docks, how the button shows, the shortcut, and
// whether the panel opens again on load.
//
// The button can be hidden in this tab (it comes back in a new tab) or always.
// Hiding it always asks for a shortcut first, so that nobody loses the way
// back to the panel. There is no shortcut by default.
import { useId, useState, type KeyboardEvent, type ReactNode } from 'react';
import type { Preferences } from './preferences.js';
import { shortcutFromEvent, shortcutLabel } from './shortcut.js';

/** What the "Floating button" row shows: the preference, or hidden in this tab. */
type ButtonChoice = 'show' | 'hover' | 'tab' | 'hidden';

export function PreferencesTab({
  preferences,
  hiddenInTab,
  onChange,
  onHideInTab,
}: {
  preferences: Preferences;
  hiddenInTab: boolean;
  onChange: (change: Partial<Preferences>) => void;
  onHideInTab: (hidden: boolean) => void;
}) {
  // "Hide always" waits for a shortcut
  const [hideAfterShortcut, setHideAfterShortcut] = useState(false);
  const [recording, setRecording] = useState(false);

  const button: ButtonChoice = hiddenInTab ? 'tab' : preferences.button;
  const chooseButton = (choice: ButtonChoice) => {
    if (choice === 'tab') {
      onHideInTab(true);
      return;
    }
    onHideInTab(false);
    if (choice === 'hidden' && !preferences.shortcut) {
      setHideAfterShortcut(true);
      setRecording(true);
      return;
    }
    setHideAfterShortcut(false);
    onChange({ button: choice });
  };

  return (
    <div className="rdt-preferences">
      <div className="rdt-tab-header">
        <h2 className="rdt-tab-title">Preferences</h2>
        <span className="rdt-spacer" />
        <span className="rdt-muted">Saved in this browser</span>
      </div>
      <div className="rdt-preferences-grid">
        <div>
          <Row title="Theme" description="Follows your system by default">
            <Segmented
              label="Theme"
              value={preferences.theme}
              options={[
                ['system', 'System'],
                ['dark', 'Dark'],
                ['light', 'Light'],
              ]}
              onChange={(theme) => onChange({ theme })}
            />
          </Row>
          <Row title="Panel position" description="Where the panel docks">
            <Segmented
              label="Panel position"
              value={preferences.panelPosition}
              options={[
                ['bottom', 'Bottom'],
                ['top', 'Top'],
              ]}
              onChange={(panelPosition) => onChange({ panelPosition })}
            />
          </Row>
          <Row title="Reopen on load" description="Keeps the panel and its tab">
            <Segmented
              label="Reopen on load"
              value={preferences.reopen ? 'on' : 'off'}
              options={[
                ['on', 'On'],
                ['off', 'Off'],
              ]}
              onChange={(value) => onChange({ reopen: value === 'on' })}
            />
          </Row>
        </div>
        <div>
          <Row
            title="Floating button"
            description={
              button === 'tab'
                ? 'Comes back in a new tab'
                : 'When hidden, use the shortcut'
            }
          >
            <Segmented
              label="Floating button"
              value={button}
              options={[
                ['show', 'Show'],
                ['hover', 'On hover'],
                ['tab', 'Hide in this tab'],
                ['hidden', 'Hide always'],
              ]}
              onChange={chooseButton}
            />
          </Row>
          <Row
            title="Open or close"
            description={
              hideAfterShortcut
                ? 'Choose a shortcut first: the button hides after'
                : recording
                  ? 'Press the keys, or Escape to cancel'
                  : 'Click, then press the new keys'
            }
          >
            <ShortcutField
              preferences={preferences}
              recording={recording}
              onRecording={(value) => {
                setRecording(value);
                if (!value) setHideAfterShortcut(false);
              }}
              onRecord={(shortcut) => {
                setRecording(false);
                if (hideAfterShortcut) {
                  setHideAfterShortcut(false);
                  onChange({ shortcut, button: 'hidden' });
                } else {
                  onChange({ shortcut });
                }
              }}
              onClear={() =>
                // Without a shortcut, a button hidden for good comes back
                onChange({
                  shortcut: null,
                  button:
                    preferences.button === 'hidden'
                      ? 'show'
                      : preferences.button,
                })
              }
            />
          </Row>
        </div>
      </div>
    </div>
  );
}

/** One preference: its name and what it does, then its control. */
function Row({
  title,
  description,
  children,
}: {
  title: string;
  description: string;
  children: ReactNode;
}) {
  const id = useId();
  return (
    <div className="rdt-preference" role="group" aria-labelledby={id}>
      <div className="rdt-preference-text">
        <div id={id} className="rdt-preference-title">
          {title}
        </div>
        <div className="rdt-muted" aria-live="polite">
          {description}
        </div>
      </div>
      {children}
    </div>
  );
}

/** A choice among a few: pressed buttons side by side, as in the design. */
function Segmented<T extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: T;
  options: readonly (readonly [T, string])[];
  onChange: (value: T) => void;
}) {
  return (
    <div className="rdt-segmented" role="group" aria-label={label}>
      {options.map(([option, text]) => (
        <button
          key={option}
          type="button"
          aria-pressed={option === value}
          onClick={() => onChange(option)}
        >
          {text}
        </button>
      ))}
    </div>
  );
}

/** The shortcut: shown, recorded from the next key press, or removed. */
function ShortcutField({
  preferences,
  recording,
  onRecording,
  onRecord,
  onClear,
}: {
  preferences: Preferences;
  recording: boolean;
  onRecording: (recording: boolean) => void;
  onRecord: (shortcut: NonNullable<Preferences['shortcut']>) => void;
  onClear: () => void;
}) {
  const [hint, setHint] = useState<string | null>(null);
  const { shortcut } = preferences;

  const onKeyDown = (event: KeyboardEvent<HTMLButtonElement>) => {
    if (!recording) return;
    // The key is for the recorder, not for the page or the panel
    event.preventDefault();
    event.stopPropagation();
    if (event.key === 'Escape') {
      setHint(null);
      onRecording(false);
      return;
    }
    const result = shortcutFromEvent(event.nativeEvent);
    if (result === 'modifier') return;
    if (result === 'needs a modifier') {
      setHint('Add Ctrl, Alt or Cmd: a key alone would take it from the page');
      return;
    }
    setHint(null);
    onRecord(result);
  };

  return (
    <div className="rdt-shortcut">
      <button
        type="button"
        className="rdt-button rdt-shortcut-button"
        aria-pressed={recording}
        // Recording starts with a click; the focus is there for the keys
        ref={(element) => {
          if (recording) element?.focus();
        }}
        onClick={() => onRecording(!recording)}
        onKeyDown={onKeyDown}
        onBlur={() => recording && onRecording(false)}
      >
        {recording
          ? 'Press the keys'
          : shortcut
            ? shortcutLabel(shortcut)
            : 'Not set'}
      </button>
      {shortcut && !recording && (
        <button type="button" className="rdt-link-button" onClick={onClear}>
          Remove
        </button>
      )}
      {hint && (
        <p className="rdt-shortcut-hint" role="alert">
          {hint}
        </p>
      )}
    </div>
  );
}
