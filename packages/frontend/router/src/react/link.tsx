/*
 * Adapted from React Router 8.5.5 (packages/react-router/lib/dom/lib.tsx,
 * Link, NavLink and useLinkClickHandler; packages/react-router/lib/dom/dom.ts,
 * shouldProcessLinkClick; packages/react-router/lib/dom/ssr/components.tsx,
 * usePrefetchBehavior), https://github.com/remix-run/react-router
 *
 * Copyright (c) React Training LLC 2015-2019
 * Copyright (c) Remix Software Inc. 2020-2021
 * Copyright (c) Shopify Inc. 2022-2023
 *
 * Published under the MIT license. The full notice is in THIRD_PARTY_NOTICES.md,
 * at the root of this package.
 *
 * Rasengan: prefetching asks the engine (`router.prefetch()`), which loads the
 * route modules and gives the URL of the data request; no masks, no view
 * transitions, no route discovery. A link with a hash navigates in the
 * application, and `<ScrollRestoration />` scrolls to its target.
 */
import {
  forwardRef,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type AnchorHTMLAttributes,
  type CSSProperties,
  type FocusEvent,
  type MouseEvent,
  type ReactNode,
  type Ref,
  type SyntheticEvent,
  type TouchEvent,
} from 'react';
import { createPath } from '../client/history.js';
import { stripBasename, type To } from '../matcher/paths.js';
import type { LinkTo, NavigateTo } from '../types/register.js';
import {
  RouteContext,
  RouterStateContext,
  useRouterContext,
} from './context.js';
import {
  useHref,
  useLocation,
  useNavigate,
  useResolvedPath,
  type RelativeRoutingType,
} from './hooks.js';

const ABSOLUTE_URL_REGEX = /^(?:[a-z][a-z0-9+.-]*:|\/\/)/i;

/**
 * When a link loads the route modules and the data of its destination:
 * `intent` on hover or focus, `viewport` once visible, `render` at once,
 * `none` never (the default).
 */
export type PrefetchBehavior = 'none' | 'intent' | 'viewport' | 'render';

export interface LinkProps extends Omit<
  AnchorHTMLAttributes<HTMLAnchorElement>,
  'href'
> {
  /** Checked against the registered pages (`Register`), any string without them. */
  to: LinkTo;
  prefetch?: PrefetchBehavior;
  /** Replace the current entry of the history instead of adding one. */
  replace?: boolean;
  /** The state to keep with the new entry of the history. */
  state?: unknown;
  /** Load the destination as a new document, as a plain `<a>`. */
  reloadDocument?: boolean;
  /** Keep the scroll position after the navigation. */
  preventScrollReset?: boolean;
  relative?: RelativeRoutingType;
  children?: ReactNode;
}

/** Whether the click is the application's to handle, not the browser's. */
function shouldProcessLinkClick(
  event: MouseEvent<HTMLAnchorElement>,
  target?: string
): boolean {
  const element = event.currentTarget;
  return (
    event.button === 0 &&
    (!target || target === '_self') &&
    !(event.metaKey || event.altKey || event.ctrlKey || event.shiftKey) &&
    !(element.hasAttribute('href') && element.hasAttribute('download'))
  );
}

/**
 * The click handler of a link: navigates in the application, unless the
 * click is the browser's (a modifier key, another target, a download).
 */
export function useLinkClickHandler(
  to: To,
  {
    target,
    replace: replaceProp,
    state,
    preventScrollReset,
    relative,
  }: {
    target?: string;
    replace?: boolean;
    state?: unknown;
    preventScrollReset?: boolean;
    relative?: RelativeRoutingType;
  } = {}
): (event: MouseEvent<HTMLAnchorElement>) => void {
  const navigate = useNavigate();
  const location = useLocation();
  const path = useResolvedPath(to, { relative });

  return useCallback(
    (event: MouseEvent<HTMLAnchorElement>) => {
      if (!shouldProcessLinkClick(event, target)) return;
      event.preventDefault();
      // A link to the current URL replaces, as a plain <a> does
      const replace =
        replaceProp !== undefined
          ? replaceProp
          : createPath(location) === createPath(path);
      // Checked where the link is written
      void navigate(to as NavigateTo, {
        replace,
        state,
        preventScrollReset,
        relative,
      });
    },
    [
      location,
      navigate,
      path,
      replaceProp,
      state,
      target,
      to,
      preventScrollReset,
      relative,
    ]
  );
}

/** An absolute URL on this site and under the base path becomes a path. */
function parseTo(
  to: To,
  basename: string
): { to: To; external: string | null } {
  if (typeof to !== 'string' || !ABSOLUTE_URL_REGEX.test(to)) {
    return { to, external: null };
  }
  if (typeof window === 'undefined') return { to, external: to };
  try {
    const current = new URL(window.location.href);
    const url = to.startsWith('//')
      ? new URL(current.protocol + to)
      : new URL(to);
    const path = stripBasename(url.pathname, basename);
    if (url.origin === current.origin && path != null) {
      return { to: path + url.search + url.hash, external: null };
    }
  } catch {
    // Not a URL the application can follow
  }
  return { to, external: to };
}

type PrefetchHandlers = {
  onFocus?: (event: FocusEvent<HTMLAnchorElement>) => void;
  onBlur?: (event: FocusEvent<HTMLAnchorElement>) => void;
  onMouseEnter?: (event: MouseEvent<HTMLAnchorElement>) => void;
  onMouseLeave?: (event: MouseEvent<HTMLAnchorElement>) => void;
  onTouchStart?: (event: TouchEvent<HTMLAnchorElement>) => void;
};

function composeEventHandlers<E extends SyntheticEvent>(
  theirs: ((event: E) => void) | undefined,
  ours: (event: E) => void
): (event: E) => void {
  return (event) => {
    theirs?.(event);
    if (!event.defaultPrevented) ours(event);
  };
}

/** Milliseconds of hover or focus before `intent` prefetches. */
const INTENT_DELAY = 100;

function usePrefetchBehavior(
  prefetch: PrefetchBehavior,
  props: PrefetchHandlers
): [boolean, React.RefObject<HTMLAnchorElement | null>, PrefetchHandlers] {
  const [maybePrefetch, setMaybePrefetch] = useState(false);
  const [shouldPrefetch, setShouldPrefetch] = useState(false);
  const ref = useRef<HTMLAnchorElement>(null);

  useEffect(() => {
    if (prefetch === 'render') setShouldPrefetch(true);
    if (
      prefetch === 'viewport' &&
      typeof IntersectionObserver !== 'undefined'
    ) {
      const observer = new IntersectionObserver(
        (entries) => {
          entries.forEach((entry) => {
            if (entry.isIntersecting) setShouldPrefetch(true);
          });
        },
        { threshold: 0.5 }
      );
      if (ref.current) observer.observe(ref.current);
      return () => observer.disconnect();
    }
  }, [prefetch]);

  useEffect(() => {
    if (!maybePrefetch) return;
    const timer = setTimeout(() => setShouldPrefetch(true), INTENT_DELAY);
    return () => clearTimeout(timer);
  }, [maybePrefetch]);

  if (prefetch !== 'intent') return [shouldPrefetch, ref, {}];

  const setIntent = () => setMaybePrefetch(true);
  const cancelIntent = () => setMaybePrefetch(false);
  return [
    shouldPrefetch,
    ref,
    {
      onFocus: composeEventHandlers(props.onFocus, setIntent),
      onBlur: composeEventHandlers(props.onBlur, cancelIntent),
      onMouseEnter: composeEventHandlers(props.onMouseEnter, setIntent),
      onMouseLeave: composeEventHandlers(props.onMouseLeave, cancelIntent),
      onTouchStart: composeEventHandlers(props.onTouchStart, setIntent),
    },
  ];
}

/**
 * Loads the route modules of the destination, and renders a prefetch link for
 * its data request.
 */
function PrefetchPage({
  to,
  relative,
}: {
  to: To;
  relative?: RelativeRoutingType;
}) {
  const { router } = useRouterContext('<Link prefetch>');
  const { matches } = useContext(RouteContext);
  const fromRouteId = matches[matches.length - 1]?.route.id;
  const [dataUrl, setDataUrl] = useState<string | null>(null);
  const key = typeof to === 'string' ? to : createPath(to);

  useEffect(() => {
    let active = true;
    void router
      .prefetch(to, { relative, fromRouteId })
      .then((url) => active && setDataUrl(url));
    return () => {
      active = false;
    };
    // `to` is compared through its path
  }, [router, key, relative, fromRouteId]);

  return dataUrl ? <link rel="prefetch" as="fetch" href={dataUrl} /> : null;
}

function mergeRefs<T>(...refs: (Ref<T> | undefined)[]) {
  return (value: T | null) => {
    for (const ref of refs) {
      if (typeof ref === 'function') ref(value);
      else if (ref) (ref as React.RefObject<T | null>).current = value;
    }
  };
}

/**
 * A link: an `<a>` whose clicks navigate in the application. An address on
 * another site, or `reloadDocument`, is left to the browser.
 */
export const Link = forwardRef<HTMLAnchorElement, LinkProps>(function Link(
  {
    onClick,
    prefetch = 'none',
    relative,
    reloadDocument,
    replace,
    state,
    target,
    to: toProp,
    preventScrollReset,
    ...rest
  },
  forwardedRef
) {
  const { basename } = useRouterContext('<Link>');
  const { to, external } = parseTo(toProp, basename);
  const href = useHref(to, { relative });
  const [shouldPrefetch, prefetchRef, prefetchHandlers] = usePrefetchBehavior(
    prefetch,
    rest
  );
  const internalOnClick = useLinkClickHandler(to, {
    replace,
    state,
    target,
    preventScrollReset,
    relative,
  });

  function handleClick(event: MouseEvent<HTMLAnchorElement>) {
    onClick?.(event);
    if (!event.defaultPrevented) internalOnClick(event);
  }

  const isSpaLink = !(external || reloadDocument);
  const link = (
    <a
      {...rest}
      {...prefetchHandlers}
      href={external || href}
      onClick={isSpaLink ? handleClick : onClick}
      ref={mergeRefs(forwardedRef, prefetchRef)}
      target={target}
    />
  );

  return shouldPrefetch && !external ? (
    <>
      {link}
      <PrefetchPage to={to} relative={relative} />
    </>
  ) : (
    link
  );
});
Link.displayName = 'Link';

/** What the `children`, `className` and `style` functions of a `<NavLink>` receive. */
export interface NavLinkRenderProps {
  /** The link's destination is the current location. */
  isActive: boolean;
  /** The navigation in progress goes to the link's destination. */
  isPending: boolean;
}

export interface NavLinkProps extends Omit<
  LinkProps,
  'className' | 'style' | 'children'
> {
  children?: ReactNode | ((props: NavLinkRenderProps) => ReactNode);
  /** Compare the paths with their case. */
  caseSensitive?: boolean;
  /** `active` and `pending` are added when the value is a string. */
  className?: string | ((props: NavLinkRenderProps) => string | undefined);
  /** Active only on its own path, not on the paths below it. */
  end?: boolean;
  style?:
    CSSProperties | ((props: NavLinkRenderProps) => CSSProperties | undefined);
}

/** A link that knows whether it is active, or pending. */
export const NavLink = forwardRef<HTMLAnchorElement, NavLinkProps>(
  function NavLink(
    {
      'aria-current': ariaCurrentProp = 'page',
      caseSensitive = false,
      className: classNameProp = '',
      end = false,
      style: styleProp,
      to,
      children,
      ...rest
    },
    ref
  ) {
    const path = useResolvedPath(to, { relative: rest.relative });
    const location = useLocation();
    const routerState = useContext(RouterStateContext);
    const { basename } = useRouterContext('<NavLink>');

    let toPathname = path.pathname;
    let locationPathname = location.pathname;
    let nextLocationPathname = routerState?.navigation.location
      ? stripBasename(routerState.navigation.location.pathname, basename) ||
        routerState.navigation.location.pathname
      : null;

    if (!caseSensitive) {
      locationPathname = locationPathname.toLowerCase();
      nextLocationPathname = nextLocationPathname?.toLowerCase() ?? null;
      toPathname = toPathname.toLowerCase();
    }

    // `/users` and `/users/` both look for a "/" after `/users`
    const endSlashPosition =
      toPathname !== '/' && toPathname.endsWith('/')
        ? toPathname.length - 1
        : toPathname.length;
    const matches = (pathname: string | null) =>
      pathname != null &&
      (pathname === toPathname ||
        (!end &&
          pathname.startsWith(toPathname) &&
          pathname.charAt(endSlashPosition) === '/'));

    const renderProps: NavLinkRenderProps = {
      isActive: matches(locationPathname),
      isPending: matches(nextLocationPathname),
    };

    const className =
      typeof classNameProp === 'function'
        ? classNameProp(renderProps)
        : [
            classNameProp,
            renderProps.isActive ? 'active' : null,
            renderProps.isPending ? 'pending' : null,
          ]
            .filter(Boolean)
            .join(' ') || undefined;

    const style =
      typeof styleProp === 'function' ? styleProp(renderProps) : styleProp;

    return (
      <Link
        {...rest}
        aria-current={renderProps.isActive ? ariaCurrentProp : undefined}
        className={className}
        ref={ref}
        style={style}
        to={to}
      >
        {typeof children === 'function' ? children(renderProps) : children}
      </Link>
    );
  }
);
NavLink.displayName = 'NavLink';
