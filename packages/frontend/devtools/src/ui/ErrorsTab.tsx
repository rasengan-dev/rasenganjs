// The Errors tab of the panel (RFC-0019, section 5): the list of the errors
// at the left, the one selected at the right, with what the popup shows of it
// and its actions. A closed error comes back here.
import type { KeyboardEvent } from 'react';
import type { DevtoolsBridge, DevtoolsError } from '../bridge.js';
import { ERROR_TITLES, shortPath, splitMessage } from './error-details.js';
import {
  ActionButton,
  ErrorBody,
  ICONS,
  useErrorDetails,
  useResolvedFrame,
} from './ErrorView.js';
import { openInEditor } from './stack.js';

/** `runtime` and `hydration` errors do not leave by themselves: they can be cleared. */
export function canClear(entry: DevtoolsError): boolean {
  return entry.source === 'runtime' || entry.source === 'hydration';
}

export function ErrorsTab({
  bridge,
  errors,
  selectedId,
  onSelect,
  onShowOverPage,
}: {
  bridge: DevtoolsBridge;
  errors: readonly DevtoolsError[];
  selectedId: number | undefined;
  onSelect: (id: number) => void;
  onShowOverPage: (id: number) => void;
}) {
  if (errors.length === 0) {
    return (
      <div className="rdt-empty">
        <p className="rdt-empty-title">No errors</p>
        <p className="rdt-muted">
          Errors of the build, of rendering, of loaders and of the page show
          here.
        </p>
      </div>
    );
  }

  // The newest first, as the button counts them
  const list = [...errors].reverse();
  const selected = list.find((entry) => entry.id === selectedId) ?? list[0]!;

  // Up and down move through the list, as in a list box
  const onKeyDown = (event: KeyboardEvent<HTMLUListElement>) => {
    if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;
    event.preventDefault();
    const index = list.indexOf(selected);
    const next =
      list[
        event.key === 'ArrowDown'
          ? Math.min(list.length - 1, index + 1)
          : Math.max(0, index - 1)
      ]!;
    onSelect(next.id);
    // The focus follows the selection
    const items = event.currentTarget.querySelectorAll('button');
    items[list.indexOf(next)]?.focus();
  };

  return (
    <div className="rdt-errors">
      <ul className="rdt-error-list" aria-label="Errors" onKeyDown={onKeyDown}>
        {list.map((entry) => (
          <li key={entry.id}>
            <ErrorListItem
              entry={entry}
              selected={entry.id === selected.id}
              onSelect={() => onSelect(entry.id)}
            />
          </li>
        ))}
      </ul>
      <div className="rdt-error-detail">
        <ErrorDetail
          key={selected.id}
          bridge={bridge}
          entry={selected}
          onShowOverPage={() => onShowOverPage(selected.id)}
        />
      </div>
    </div>
  );
}

/** One error of the list: its message, its kind, its file and its count. */
function ErrorListItem({
  entry,
  selected,
  onSelect,
}: {
  entry: DevtoolsError;
  selected: boolean;
  onSelect: () => void;
}) {
  const frame = useResolvedFrame(entry);
  const { title } = splitMessage(entry.error);
  const where = frame ? `${shortPath(frame.path)}:${frame.line}` : undefined;

  return (
    <button
      type="button"
      className="rdt-error-item"
      aria-pressed={selected}
      // Only the selected one is in the tab order: the arrows move through
      tabIndex={selected ? 0 : -1}
      onClick={onSelect}
    >
      <span className="rdt-error-item-title">{title}</span>
      <span className="rdt-error-item-meta">
        {ERROR_TITLES[entry.source]}
        {where && <>, {where}</>}
        {entry.count > 1 && (
          <span className="rdt-error-item-count">{entry.count} times</span>
        )}
      </span>
    </button>
  );
}

/** The error selected, with its actions next to the message. */
function ErrorDetail({
  bridge,
  entry,
  onShowOverPage,
}: {
  bridge: DevtoolsBridge;
  entry: DevtoolsError;
  onShowOverPage: () => void;
}) {
  const details = useErrorDetails(bridge, entry);
  const { file } = details;

  const actions = (
    <>
      <ActionButton icon={ICONS.overPage} onClick={onShowOverPage}>
        Show over the page
      </ActionButton>
      {details.canRetry && (
        <ActionButton icon={ICONS.retry} onClick={details.retry}>
          Try again
        </ActionButton>
      )}
      {canClear(entry) && (
        <ActionButton
          icon={ICONS.clear}
          onClick={() => bridge.errors.remove(entry.id)}
        >
          Clear
        </ActionButton>
      )}
      {file && (
        <ActionButton icon={ICONS.open} onClick={() => openInEditor(file)}>
          Open file
        </ActionButton>
      )}
    </>
  );

  return <ErrorBody details={details} actions={actions} />;
}
