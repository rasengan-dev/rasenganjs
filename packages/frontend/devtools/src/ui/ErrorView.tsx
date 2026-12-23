// What the popup and the Errors tab of the panel show of one error: its
// message and where it happened, the `Response` a loader threw, the code
// around it, its call stack and its component stack, and the actions on it.
// The popup and the panel lay them out differently; the content is the same.
import { useEffect, useState, type ReactNode } from 'react';
import type { DevtoolsBridge, DevtoolsError } from '../bridge.js';
import { Code, CodeBlock } from './components.js';
import {
  agentText,
  dataAsText,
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

/** An icon of 16 pixels, drawn with strokes, as in the design. */
export function Icon({ path }: { path: string }) {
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

/** The paths of the icons of the design. */
export const ICONS = {
  previous: 'M10 4L6 8l4 4',
  next: 'M6 4l4 4-4 4',
  down: 'M4 6l4 4 4-4',
  close: 'M4 4l8 8M12 4l-8 8',
  open: 'M6 3H3v10h10v-3M9 3h4v4M13 3L7.5 8.5',
  retry: 'M13 8a5 5 0 1 1-1.5-3.5M13 2.5v3h-3',
  copy: 'M5.5 5.5V3a1 1 0 0 1 1-1H13a1 1 0 0 1 1 1v6.5a1 1 0 0 1-1 1h-2.5M3 5.5h6.5a1 1 0 0 1 1 1V13a1 1 0 0 1-1 1H3a1 1 0 0 1-1-1V6.5a1 1 0 0 1 1-1z',
  overPage:
    'M2 4a1.5 1.5 0 0 1 1.5-1.5h9A1.5 1.5 0 0 1 14 4v8a1.5 1.5 0 0 1-1.5 1.5h-9A1.5 1.5 0 0 1 2 12zM5 6h6v4.5H5z',
  panel:
    'M2 4a1.5 1.5 0 0 1 1.5-1.5h9A1.5 1.5 0 0 1 14 4v8a1.5 1.5 0 0 1-1.5 1.5h-9A1.5 1.5 0 0 1 2 12zM2 9.5h12',
  clear: 'M3 4.5h10M6.5 4.5V3h3v1.5M4.5 4.5l.6 8.5h5.8l.6-8.5',
  pause: 'M5.5 3.5v9M10.5 3.5v9',
  resume: 'M5 3.5l7 4.5-7 4.5z',
  preferences:
    'M2 5h7M13 5h1M2 11h1M7 11h7M11 3a2 2 0 1 1 0 4 2 2 0 0 1 0-4zM5 9a2 2 0 1 1 0 4 2 2 0 0 1 0-4z',
};

/**
 * The first frame of the application at its place in the source, and the
 * lines around it, read from the development server.
 */
export function useCodeFrame(frame: StackFrame | undefined) {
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

/** The first frame of the application, at its place in the source. */
export function useResolvedFrame(entry: DevtoolsError): StackFrame | undefined {
  const frame = firstAppFrame(entry.error);
  const [resolved, setResolved] = useState(frame);
  const key = frame?.raw ?? '';
  useEffect(() => {
    setResolved(frame);
    if (!frame) return;
    let current = true;
    resolveFrame(frame).then((next) => {
      if (current) setResolved(next);
    });
    return () => {
      current = false;
    };
  }, [key]);
  return resolved;
}

/** Everything shown of one error, and its actions. */
export function useErrorDetails(bridge: DevtoolsBridge, entry: DevtoolsError) {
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

  return {
    entry,
    title,
    rest,
    showRest,
    context,
    response,
    source,
    frame,
    codeFrame,
    file,
    copied,
    copy,
    canRetry,
    retry,
  };
}

export type ErrorDetailsView = ReturnType<typeof useErrorDetails>;

/** A button of the design: an icon and a label. */
export function ActionButton({
  icon,
  children,
  primary,
  onClick,
}: {
  icon: string;
  children: ReactNode;
  primary?: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      className="rdt-button"
      data-primary={primary ? '' : undefined}
      onClick={onClick}
    >
      <Icon path={icon} />
      {children}
    </button>
  );
}

/**
 * The content of an error. `actions` sit next to the message (the panel); the
 * popup puts its own in a footer.
 */
export function ErrorBody({
  details,
  messageId,
  actions,
}: {
  details: ErrorDetailsView;
  messageId?: string;
  actions?: ReactNode;
}) {
  const { entry, title, rest, showRest, context, response, source } = details;
  const { frame, codeFrame } = details;

  return (
    <>
      <div className="rdt-error-head">
        <div className="rdt-error-head-text">
          <p id={messageId} className="rdt-error-message">
            {title}
          </p>
          <p className="rdt-error-context">{context}</p>
        </div>
        {actions && <div className="rdt-error-head-actions">{actions}</div>}
      </div>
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
