// The popup of blocking errors (RFC-0019, section 7, [Decision 0032]): a
// modal dialog over the page, one error at a time with "1 of 2". It takes the
// focus, `Escape` closes it, and it gives the focus back.
//
// Its layout follows the design of the devtools: a header with the kind of
// the error and the pager, the content of `ErrorView.tsx`, and a footer with
// the actions. "Open in panel" closes it and selects the error in the panel.
import { useEffect, useRef } from 'react';
import type { DevtoolsBridge, DevtoolsError } from '../bridge.js';
import { IconButton, Logo } from './components.js';
import { ERROR_TITLES } from './error-details.js';
import {
  ActionButton,
  ErrorBody,
  Icon,
  ICONS,
  useErrorDetails,
} from './ErrorView.js';
import { openInEditor } from './stack.js';

/** The element that has the focus, inside Shadow DOMs too. */
export function deepActiveElement(): HTMLElement | null {
  let element = document.activeElement as HTMLElement | null;
  while (element?.shadowRoot?.activeElement) {
    element = element.shadowRoot.activeElement as HTMLElement;
  }
  return element;
}

/**
 * Opens and closes a `<dialog>` as a modal one, and gives the focus back to
 * what had it before.
 */
function useModal(open: boolean) {
  const dialog = useRef<HTMLDialogElement>(null);
  const before = useRef<HTMLElement | null>(null);

  useEffect(() => {
    const element = dialog.current;
    if (!element) return;
    if (open && !element.open) {
      before.current = deepActiveElement();
      // `showModal()` keeps the focus inside, and makes the page inert
      if (typeof element.showModal === 'function') element.showModal();
      else element.setAttribute('open', '');
    } else if (!open && element.open) {
      if (typeof element.close === 'function') element.close();
      else element.removeAttribute('open');
      const previous = before.current;
      before.current = null;
      if (previous?.isConnected) previous.focus({ preventScroll: true });
    }
  }, [open]);

  return dialog;
}

export function ErrorPopup({
  bridge,
  entries,
  selectedId,
  open,
  onSelect,
  onClose,
  onOpenInPanel,
}: {
  bridge: DevtoolsBridge;
  /** The errors it pages through. */
  entries: readonly DevtoolsError[];
  selectedId: number | undefined;
  open: boolean;
  onSelect: (id: number) => void;
  onClose: () => void;
  /**
   * Closes the popup and shows the error in the panel. Absent without the
   * panel (`devtools: false`).
   */
  onOpenInPanel?: (id: number) => void;
}) {
  const dialog = useModal(open && entries.length > 0);
  const index = Math.max(
    0,
    entries.findIndex((entry) => entry.id === selectedId)
  );
  const entry = entries[index] ?? entries[entries.length - 1];

  return (
    <dialog
      ref={dialog}
      className="rdt-popup"
      aria-labelledby="rdt-popup-title"
      aria-describedby="rdt-popup-message"
      // `Escape`: the dialog closes through `onClose`, which keeps the state
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
    >
      {entry && (
        <>
          <header className="rdt-popup-header">
            <Logo className="rdt-popup-logo" />
            <span
              id="rdt-popup-title"
              className="rdt-kind"
              data-blocking={entry.blocking ? '' : undefined}
            >
              {ERROR_TITLES[entry.source]}
            </span>
            {entry.count > 1 && (
              <span className="rdt-muted">{entry.count} times</span>
            )}
            <span className="rdt-spacer" />
            {entries.length > 1 && (
              <>
                <IconButton
                  label="Previous error"
                  disabled={index === 0}
                  onClick={() => onSelect(entries[index - 1]!.id)}
                >
                  <Icon path={ICONS.previous} />
                </IconButton>
                <span className="rdt-pager-text" aria-live="polite">
                  {index + 1} of {entries.length}
                </span>
                <IconButton
                  label="Next error"
                  disabled={index === entries.length - 1}
                  onClick={() => onSelect(entries[index + 1]!.id)}
                >
                  <Icon path={ICONS.next} />
                </IconButton>
                <span className="rdt-divider" aria-hidden="true" />
              </>
            )}
            <IconButton
              label={onOpenInPanel ? 'Close, keep in the panel' : 'Close'}
              onClick={onClose}
            >
              <Icon path={ICONS.close} />
            </IconButton>
          </header>
          <PopupContent
            key={entry.id}
            bridge={bridge}
            entry={entry}
            onOpenInPanel={
              onOpenInPanel ? () => onOpenInPanel(entry.id) : undefined
            }
          />
        </>
      )}
    </dialog>
  );
}

/** The body and the footer of the popup, for one error. */
function PopupContent({
  bridge,
  entry,
  onOpenInPanel,
}: {
  bridge: DevtoolsBridge;
  entry: DevtoolsError;
  onOpenInPanel?: () => void;
}) {
  const details = useErrorDetails(bridge, entry);
  const { file } = details;

  return (
    <>
      <div className="rdt-popup-body">
        <ErrorBody details={details} messageId="rdt-popup-message" />
      </div>

      <footer className="rdt-popup-footer">
        <ActionButton icon={ICONS.copy} onClick={details.copy}>
          {details.copied ? 'Copied' : 'Copy for an agent'}
        </ActionButton>
        {details.canRetry && (
          <ActionButton icon={ICONS.retry} onClick={details.retry}>
            Try again
          </ActionButton>
        )}
        {onOpenInPanel && (
          <ActionButton icon={ICONS.panel} onClick={onOpenInPanel}>
            Open in panel
          </ActionButton>
        )}
        {file && (
          <ActionButton
            icon={ICONS.open}
            primary
            onClick={() => openInEditor(file)}
          >
            Open file
          </ActionButton>
        )}
      </footer>
    </>
  );
}
