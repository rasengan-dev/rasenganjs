/*
 * Adapted from React Router 8.5.5 (packages/react-router/lib/components.tsx,
 * Navigate, Outlet and Await; packages/react-router/lib/dom/lib.tsx,
 * ScrollRestoration and useScrollRestoration),
 * https://github.com/remix-run/react-router
 *
 * Copyright (c) React Training LLC 2015-2019
 * Copyright (c) Remix Software Inc. 2020-2021
 * Copyright (c) Shopify Inc. 2022-2023
 *
 * Published under the MIT license. The full notice is in THIRD_PARTY_NOTICES.md,
 * at the root of this package.
 *
 * Rasengan: `<ScrollRestoration />` applies the engine's scroll with
 * `applyScroll()`, and keeps the `alwaysToTop` and `target` props of the
 * component `rasengan` had; no inline script for server rendering.
 */
import {
  Component,
  use,
  useEffect,
  useLayoutEffect,
  type ErrorInfo,
  type ReactElement,
  type ReactNode,
  type RefObject,
} from 'react';
import type { NavigateTo } from '../types/register.js';
import { applyScroll } from '../client/scroll.js';
import type { GetScrollRestorationKeyFunction } from '../client/router.js';
import {
  AwaitContext,
  type AwaitContextObject,
  useRouterContext,
  useRouterStateContext,
} from './context.js';
import {
  useAsyncValue,
  useNavigate,
  useOutlet,
  type RelativeRoutingType,
} from './hooks.js';

export interface NavigateProps {
  to: NavigateTo;
  replace?: boolean;
  state?: unknown;
  relative?: RelativeRoutingType;
}

/** Navigates once rendered. Prefer `throw redirect()` in a loader, which answers before rendering. */
export function Navigate({
  to,
  replace,
  state,
  relative,
}: NavigateProps): null {
  const navigate = useNavigate();
  const key = typeof to === 'string' ? to : JSON.stringify(to);
  useEffect(() => {
    void navigate(to, { replace, state, relative });
    // Navigates once per destination
  }, [key]);
  return null;
}

/** Renders the child route; `context` is given to it through `useOutletContext()`. */
export function Outlet({
  context,
}: {
  context?: unknown;
}): ReactElement | null {
  return useOutlet(context);
}

export interface AwaitProps<T> {
  /** The promise (or the value) to wait for: a promise a loader returned in its props. */
  resolve: T | Promise<T>;
  /** Rendered with the value, or a function of the value. */
  children: ReactNode | ((value: T) => ReactNode);
  /** Rendered when the promise is rejected; `useAsyncError()` gives the reason. */
  errorElement?: ReactNode;
}

/**
 * Renders the value of a promise once it settles, inside the closest
 * `<Suspense>`, which shows its fallback meanwhile.
 */
export function Await<T>({
  resolve,
  children,
  errorElement,
}: AwaitProps<T>): ReactElement {
  return (
    <AwaitErrorBoundary errorElement={errorElement} resolve={resolve}>
      <ResolveAwait resolve={resolve}>{children}</ResolveAwait>
    </AwaitErrorBoundary>
  );
}

function ResolveAwait<T>({
  resolve,
  children,
}: {
  resolve: T | Promise<T>;
  children: ReactNode | ((value: T) => ReactNode);
}): ReactElement {
  const value = resolve instanceof Promise ? use(resolve) : (resolve as T);
  const settled: AwaitContextObject = { status: 'fulfilled', value };
  return (
    <AwaitContext.Provider value={settled}>
      {typeof children === 'function' ? (
        <RenderAwaitFunction
          render={children as (value: unknown) => ReactNode}
        />
      ) : (
        children
      )}
    </AwaitContext.Provider>
  );
}

function RenderAwaitFunction({
  render,
}: {
  render: (value: unknown) => ReactNode;
}) {
  return <>{render(useAsyncValue())}</>;
}

interface AwaitErrorBoundaryProps {
  errorElement?: ReactNode;
  resolve: unknown;
  children: ReactNode;
}

class AwaitErrorBoundary extends Component<
  AwaitErrorBoundaryProps,
  { error: unknown; resolve: unknown }
> {
  constructor(props: AwaitErrorBoundaryProps) {
    super(props);
    this.state = { error: undefined, resolve: props.resolve };
  }

  static getDerivedStateFromError(error: unknown) {
    return { error };
  }

  static getDerivedStateFromProps(
    props: AwaitErrorBoundaryProps,
    state: { error: unknown; resolve: unknown }
  ) {
    // Another promise: its outcome is not known yet
    return props.resolve !== state.resolve
      ? { error: undefined, resolve: props.resolve }
      : null;
  }

  componentDidCatch(error: unknown, errorInfo: ErrorInfo) {
    if (this.props.errorElement === undefined) {
      console.error('<Await> caught the following error', error, errorInfo);
    }
  }

  render() {
    if (this.state.error === undefined) return this.props.children;
    // Without an errorElement, the error goes up to the route's boundary
    if (this.props.errorElement === undefined) throw this.state.error;
    return (
      <AwaitContext.Provider
        value={{ status: 'rejected', reason: this.state.error }}
      >
        {this.props.errorElement}
      </AwaitContext.Provider>
    );
  }
}

export interface ScrollRestorationProps {
  /** The key a position is saved under: the location's key by default. */
  getKey?: GetScrollRestorationKeyFunction;
  /** The session storage entry the positions are kept in across reloads. */
  storageKey?: string;
  /** Always scroll to the top after a navigation, back and forward included. */
  alwaysToTop?: boolean;
  /** The element that scrolls, when the page does not scroll the window. */
  target?: RefObject<HTMLElement | null>;
}

const SCROLL_RESTORATION_STORAGE_KEY = 'rasengan-scroll-positions';

let savedScrollPositions: Record<string, number> = {};

/**
 * Restores the scroll position on back and forward navigations, scrolls to
 * the element a hash names, and to the top on other navigations, unless the
 * navigation kept the scroll (`preventScrollReset`). Render it once, in the
 * root layout.
 */
export function ScrollRestoration({
  getKey,
  storageKey = SCROLL_RESTORATION_STORAGE_KEY,
  alwaysToTop = false,
  target,
}: ScrollRestorationProps): null {
  const { router } = useRouterContext('<ScrollRestoration>');
  const state = useRouterStateContext('<ScrollRestoration>');

  // The browser must not restore the scroll on its own
  useEffect(() => {
    window.history.scrollRestoration = 'manual';
    return () => {
      window.history.scrollRestoration = 'auto';
    };
  }, []);

  // Positions saved in an earlier visit of the page, kept across reloads
  useLayoutEffect(() => {
    try {
      const saved = sessionStorage.getItem(storageKey);
      if (saved) savedScrollPositions = JSON.parse(saved);
    } catch {
      // No storage, or an entry written by something else
    }

    const save = () => {
      try {
        sessionStorage.setItem(
          storageKey,
          JSON.stringify(savedScrollPositions)
        );
      } catch {
        // The storage is full or forbidden: positions stay in memory
      }
    };
    window.addEventListener('pagehide', save);

    const disable = router.enableScrollRestoration(
      savedScrollPositions,
      () => (target?.current ? target.current.scrollTop : window.scrollY),
      getKey
    );
    return () => {
      window.removeEventListener('pagehide', save);
      disable();
    };
  }, [router, storageKey, getKey, target]);

  useLayoutEffect(() => {
    const container = target?.current;
    if (alwaysToTop) {
      if (state.restoreScrollPosition === false) return;
      if (container) container.scrollTo(0, 0);
      else window.scrollTo(0, 0);
      return;
    }
    applyScroll(state, window, container);
    // Once per committed location
  }, [state.location]);

  return null;
}
