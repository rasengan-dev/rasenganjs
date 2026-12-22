// The popup of blocking errors (RFC-0019, section 7, [Decision 0032]): a
// modal dialog over the page, one error at a time with "1 of 2". It takes the
// focus, `Escape` closes it, and it gives the focus back.
//
// Its layout follows the design of the devtools: a header with the kind of
// the error and the pager, the message and where it happened, the code
// around it, the call stack, and a footer with the actions.
import { useEffect, useRef, useState } from 'react';
import type { DevtoolsBridge, DevtoolsError } from '../bridge.js';
import { Code, CodeBlock, IconButton, Logo } from './components.js';
import {
  agentText,
  dataAsText,
  ERROR_TITLES,
  errorContext,
  routeSource,
  routesToRetry,
  shortPath,
  splitMessage,
  thrownResponse,
} from './error-details.js';
import { languageOf, tokenizeLines } from './highlight.js';
import {
  editorFile,
  fetchCodeFrame,
  firstAppFrame,
  isFrameworkFrame,
  openInEditor,
  parseStack,
  resolveFrame,
  type CodeFrame,
  type StackFrame,
} from './stack.js';

/** The element that has the focus, inside Shadow DOMs too. */
function deepActiveElement(): HTMLElement | null {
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

/**
 * The first frame of the application at its place in the source, and the
 * lines around it, read from the development server.
 */
function useCodeFrame(frame: StackFrame | undefined) {
  const [result, setResult] = useState<{
    frame: StackFrame;
    codeFrame: CodeFrame | null;
  } | null>(null);
  const key = frame ? frame.raw : '';

  useEffect(() => {
    setResult(null);
    if (!frame) return;
    let current = true;
    resolveFrame(frame)
      .then(async (resolved) => ({
        frame: resolved,
        codeFrame: await fetchCodeFrame(resolved),
      }))
      .then((next) => {
        if (current) setResult(next);
      });
    return () => {
      current = false;
    };
  }, [key]);

  return result;
}

/** An icon of 16 pixels, drawn with strokes, as in the design. */
function Icon({ path }: { path: string }) {
  return (
    <svg
      viewBox="0 0 16 16"
      width="16"
      height="16"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      <path d={path} />
    </svg>
  );
}

const ICONS = {
  previous: 'M10 4L6 8l4 4',
  next: 'M6 4l4 4-4 4',
  close: 'M4 4l8 8M12 4l-8 8',
  open: 'M6 3H3v10h10v-3M9 3h4v4M13 3L7.5 8.5',
  retry: 'M13 8a5 5 0 1 1-1.5-3.5M13 2.5v3h-3',
  copy: 'M5.5 5.5V3a1 1 0 0 1 1-1H13a1 1 0 0 1 1 1v6.5a1 1 0 0 1-1 1h-2.5M3 5.5h6.5a1 1 0 0 1 1 1V13a1 1 0 0 1-1 1H3a1 1 0 0 1-1-1V6.5a1 1 0 0 1 1-1z',
};

export function ErrorPopup({
  bridge,
  entries,
  selectedId,
  open,
  onSelect,
  onClose,
}: {
  bridge: DevtoolsBridge;
  /** The errors it pages through. */
  entries: readonly DevtoolsError[];
  selectedId: number | undefined;
  open: boolean;
  onSelect: (id: number) => void;
  onClose: () => void;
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
            <IconButton label="Close, the error stays" onClick={onClose}>
              <Icon path={ICONS.close} />
            </IconButton>
          </header>
          <ErrorDetails key={entry.id} bridge={bridge} entry={entry} />
        </>
      )}
    </dialog>
  );
}

/** One error: its message, its code and its stack, and the actions. */
function ErrorDetails({
  bridge,
  entry,
}: {
  bridge: DevtoolsBridge;
  entry: DevtoolsError;
}) {
  const response = thrownResponse(bridge, entry);
  const source = routeSource(bridge, entry.routeId);
  // The stack of a thrown `Response` is the router's: the route tells more
  const appFrame = response ? undefined : firstAppFrame(entry.error);
  const resolved = useCodeFrame(appFrame);
  const frame = resolved?.frame ?? appFrame;
  const codeFrame = resolved?.codeFrame ?? null;
  const file = frame ? editorFile(frame) : source;
  const route =
    entry.routeId !== undefined ? { id: entry.routeId, source } : undefined;

  const { title, rest } = splitMessage(entry.error);
  const location = bridge.app?.router.state.location;
  const context = errorContext({
    entry,
    started: bridge.app !== undefined,
    onServer: appFrame?.kind === 'file',
    path: location ? location.pathname + location.search : undefined,
  });
  // Vite's message holds its own code frame: ours replaces it
  const showRest = rest !== '' && !(entry.source === 'build' && codeFrame);

  const [copied, setCopied] = useState(false);
  const copy = () => {
    const text = agentText({ entry, file, codeFrame, response, route });
    navigator.clipboard?.writeText(text).then(
      () => setCopied(true),
      (error) => {
        console.error('[rasengan] The devtools could not copy:', error);
      }
    );
  };
  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(false), 2000);
    return () => clearTimeout(timer);
  }, [copied]);

  const canRetry =
    entry.source === 'loader' &&
    entry.routeId !== undefined &&
    bridge.app !== undefined;
  const retry = () => {
    const app = bridge.app;
    if (!app || entry.routeId === undefined) return;
    app.router
      .revalidate({ routes: routesToRetry(bridge, entry.routeId) })
      .catch((error) => {
        console.error('[rasengan] The devtools could not reload:', error);
      });
  };

  return (
    <>
      <div className="rdt-popup-body">
        <p id="rdt-popup-message" className="rdt-error-message">
          {title}
        </p>
        <p className="rdt-error-context">{context}</p>
        {showRest && <pre className="rdt-error-rest">{rest}</pre>}

        {response && (
          <div className="rdt-box">
            <div className="rdt-box-title">
              Thrown response: {response.status} {response.statusText}
              {source && <> in {source}</>}
            </div>
            {response.data !== undefined && (
              <CodeBlock
                className="rdt-box-body"
                text={dataAsText(response.data)}
                language={typeof response.data === 'string' ? 'text' : 'json'}
              />
            )}
          </div>
        )}

        {frame && codeFrame && (
          <CodeFrameView path={frame.path} frame={codeFrame} />
        )}

        {!response && entry.error.stack && (
          <StackView stack={entry.error.stack} />
        )}
        {entry.componentStack && (
          <details className="rdt-disclosure">
            <summary>Component stack</summary>
            <pre className="rdt-pre">{entry.componentStack.trim()}</pre>
          </details>
        )}
      </div>

      <footer className="rdt-popup-footer">
        <button type="button" className="rdt-button" onClick={copy}>
          <Icon path={ICONS.copy} />
          {copied ? 'Copied' : 'Copy for an agent'}
        </button>
        {canRetry && (
          <button type="button" className="rdt-button" onClick={retry}>
            <Icon path={ICONS.retry} />
            Try again
          </button>
        )}
        {file && (
          <button
            type="button"
            className="rdt-button"
            data-primary=""
            onClick={() => openInEditor(file)}
          >
            <Icon path={ICONS.open} />
            Open file
          </button>
        )}
      </footer>
    </>
  );
}

/** The lines around the error, colored, the line of the error marked. */
function CodeFrameView({ path, frame }: { path: string; frame: CodeFrame }) {
  const lines = tokenizeLines(frame.lines.join('\n'), languageOf(path));
  return (
    <figure className="rdt-box rdt-code">
      <figcaption className="rdt-box-title">
        {shortPath(path)}:{frame.line}
      </figcaption>
      <div className="rdt-code-lines">
        {lines.map((tokens, index) => {
          const number = frame.start + index;
          const marked = number === frame.line;
          return (
            <div key={number}>
              <div
                className="rdt-code-line"
                data-marked={marked ? '' : undefined}
              >
                <span className="rdt-code-number" aria-hidden="true">
                  {number}
                </span>
                <span className="rdt-code-text">
                  <Code tokens={tokens} />
                  {marked && (
                    <span className="rdt-visually-hidden"> (the error)</span>
                  )}
                </span>
              </div>
              {marked && frame.column > 0 && (
                <div
                  className="rdt-code-line rdt-code-caret"
                  data-marked=""
                  aria-hidden="true"
                >
                  <span className="rdt-code-number" />
                  <span className="rdt-code-text">
                    {' '.repeat(frame.column - 1)}^
                  </span>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </figure>
  );
}

/** The frames of the application; those of the framework on demand. */
function StackView({ stack }: { stack: string }) {
  const [all, setAll] = useState(false);
  const frames = parseStack(stack);
  if (frames.length === 0) return null;

  const framework = frames.filter(isFrameworkFrame).length;
  const shown = all ? frames : frames.filter((f) => !isFrameworkFrame(f));

  return (
    <section className="rdt-stack" aria-label="Call stack">
      <div className="rdt-stack-header">
        <span className="rdt-stack-title">Call stack</span>
        {framework > 0 && (
          <button
            type="button"
            className="rdt-link-button"
            aria-pressed={all}
            onClick={() => setAll(!all)}
          >
            {all
              ? 'Hide framework frames'
              : `Show framework frames (${framework})`}
          </button>
        )}
      </div>
      {shown.length === 0 ? (
        <p className="rdt-muted">Only frames of the framework.</p>
      ) : (
        shown.map((frame, index) => <FrameLine key={index} frame={frame} />)
      )}
    </section>
  );
}

function FrameLine({ frame }: { frame: StackFrame }) {
  // A frame of the application shows its place in the source; a frame of the
  // framework is not worth a request
  const [resolved, setResolved] = useState(frame);
  const framework = isFrameworkFrame(frame);
  useEffect(() => {
    if (framework) return;
    let current = true;
    resolveFrame(frame).then((next) => {
      if (current) setResolved(next);
    });
    return () => {
      current = false;
    };
  }, [frame.raw]);

  const file = editorFile(resolved);
  const shown = `${shortPath(resolved.path)}:${resolved.line}:${resolved.column}`;
  return (
    <button
      type="button"
      className="rdt-frame"
      data-framework={framework ? '' : undefined}
      title={`Open ${file}`}
      onClick={() => openInEditor(file)}
    >
      <span className="rdt-frame-name">{frame.name ?? '(anonymous)'}</span>
      <span className="rdt-frame-file">{shown}</span>
    </button>
  );
}
