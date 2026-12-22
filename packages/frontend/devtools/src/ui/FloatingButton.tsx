// The floating button (RFC-0019, section 6): the Rasengan.js logo in a
// corner of the page. Blue at rest, turning while the application is busy,
// and after a moment widened to name where it goes; red with a count when
// there are errors. It can be dragged, or moved with the arrow keys, to
// another corner.
import {
  useEffect,
  useId,
  useRef,
  useState,
  type KeyboardEvent,
  type PointerEvent,
} from 'react';
import { Badge, Logo } from './components.js';
import type { Corner } from './preferences.js';

export type ButtonState = 'idle' | 'loading' | 'errors';

/** How long a load runs, in milliseconds, before the button names where it goes. */
export const DETAIL_DELAY = 300;

/** How far the pointer moves, in pixels, before a press becomes a drag. */
const DRAG_THRESHOLD = 5;

/** The corner nearest to a point of the viewport. */
export function nearestCorner(x: number, y: number): Corner {
  const vertical = y < window.innerHeight / 2 ? 'top' : 'bottom';
  const horizontal = x < window.innerWidth / 2 ? 'left' : 'right';
  return `${vertical}-${horizontal}`;
}

/** The corner an arrow key leads to, or `undefined` for another key. */
export function cornerAfterKey(
  corner: Corner,
  key: string
): Corner | undefined {
  const [vertical, horizontal] = corner.split('-') as [string, string];
  switch (key) {
    case 'ArrowUp':
      return `top-${horizontal}` as Corner;
    case 'ArrowDown':
      return `bottom-${horizontal}` as Corner;
    case 'ArrowLeft':
      return `${vertical}-left` as Corner;
    case 'ArrowRight':
      return `${vertical}-right` as Corner;
    default:
      return undefined;
  }
}

/** What the label says, read by screen readers. */
export function buttonLabel(
  state: ButtonState,
  errorCount: number,
  destination?: string | null
): string {
  if (errorCount > 0) {
    return `Rasengan.js devtools, ${errorCount} ${errorCount === 1 ? 'error' : 'errors'}`;
  }
  if (state === 'loading') {
    return destination
      ? `Rasengan.js devtools, loading ${destination}`
      : 'Rasengan.js devtools, loading';
  }
  return 'Rasengan.js devtools';
}

interface Drag {
  pointerId: number;
  startX: number;
  startY: number;
  /** The center of the button when the press started. */
  centerX: number;
  centerY: number;
  moved: boolean;
}

export function FloatingButton({
  state,
  destination,
  visibility = 'show',
  errorCount,
  corner,
  onMove,
  onActivate,
}: {
  state: ButtonState;
  /** Where the application is going, while it loads. */
  destination?: string | null;
  /** `hover`: seen only under the pointer or with the focus, and with errors. */
  visibility?: 'show' | 'hover';
  errorCount: number;
  corner: Corner;
  onMove: (corner: Corner) => void;
  onActivate: () => void;
}) {
  const drag = useRef<Drag | null>(null);
  // Set when a drag ends, so that the click that follows does nothing
  const justDragged = useRef(false);
  const [offset, setOffset] = useState<{ x: number; y: number } | null>(null);
  const hintId = useId();

  // A quick load only turns the logo: the path shows once it lasts
  const [detailed, setDetailed] = useState(false);
  const loading = state === 'loading';
  useEffect(() => {
    setDetailed(false);
    if (!loading) return;
    const timer = setTimeout(() => setDetailed(true), DETAIL_DELAY);
    return () => clearTimeout(timer);
  }, [loading]);
  const path = loading && detailed ? destination : null;

  const onPointerDown = (event: PointerEvent<HTMLButtonElement>) => {
    if (event.button !== 0) return;
    const rect = event.currentTarget.getBoundingClientRect();
    // From the press on: a quick move leaves the button before the first
    // `pointermove`, which would then go to the page
    event.currentTarget.setPointerCapture?.(event.pointerId);
    drag.current = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      centerX: rect.left + rect.width / 2,
      centerY: rect.top + rect.height / 2,
      moved: false,
    };
  };

  const onPointerMove = (event: PointerEvent<HTMLButtonElement>) => {
    const current = drag.current;
    if (!current || current.pointerId !== event.pointerId) return;
    const x = event.clientX - current.startX;
    const y = event.clientY - current.startY;
    if (!current.moved) {
      if (Math.hypot(x, y) < DRAG_THRESHOLD) return;
      current.moved = true;
    }
    setOffset({ x, y });
  };

  const endDrag = (
    event: PointerEvent<HTMLButtonElement>,
    cancelled: boolean
  ) => {
    const current = drag.current;
    if (!current || current.pointerId !== event.pointerId) return;
    drag.current = null;
    if (!current.moved) return;

    justDragged.current = true;
    setOffset(null);
    if (cancelled) return;
    onMove(
      nearestCorner(
        current.centerX + event.clientX - current.startX,
        current.centerY + event.clientY - current.startY
      )
    );
  };

  const onKeyDown = (event: KeyboardEvent<HTMLButtonElement>) => {
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    const next = cornerAfterKey(corner, event.key);
    if (!next) return;
    event.preventDefault();
    if (next !== corner) onMove(next);
  };

  const onClick = () => {
    if (justDragged.current) {
      justDragged.current = false;
      return;
    }
    onActivate();
  };

  return (
    <button
      type="button"
      className="rdt-fab"
      data-corner={corner}
      data-state={state}
      data-visibility={visibility}
      data-detailed={path ? '' : undefined}
      data-dragging={offset ? '' : undefined}
      style={
        offset
          ? { transform: `translate(${offset.x}px, ${offset.y}px)` }
          : undefined
      }
      aria-label={buttonLabel(state, errorCount, path)}
      aria-describedby={hintId}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={(event) => endDrag(event, false)}
      onPointerCancel={(event) => endDrag(event, true)}
      onKeyDown={onKeyDown}
      onClick={onClick}
    >
      <Logo className="rdt-fab-logo" />
      <span className="rdt-fab-ring" aria-hidden="true" />
      {path && (
        <span className="rdt-fab-path" aria-hidden="true">
          {path}
        </span>
      )}
      {errorCount > 0 && <Badge className="rdt-fab-count" count={errorCount} />}
      <span id={hintId} className="rdt-visually-hidden">
        Drag it, or use the arrow keys, to move it to another corner.
      </span>
    </button>
  );
}
