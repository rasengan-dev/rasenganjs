// The browser engine: history, navigation, loading and hydration (RFC-0018, section 1).
// History, navigation state, loading, revalidation, redirects, scroll and
// blocking (tickets 11 and 12), hydration data and data requests.
export {
  createBrowserHistory,
  createMemoryHistory,
  createPath,
  createLocation,
} from './client/history.js';
export type {
  History,
  HistoryAction,
  HistoryListener,
  HistoryUpdate,
  Location,
  BrowserHistoryOptions,
  MemoryHistory,
  MemoryHistoryOptions,
  InitialEntry,
} from './client/history.js';
export {
  createRouter,
  findNearestBoundary,
  IDLE_NAVIGATION,
  IDLE_BLOCKER,
} from './client/router.js';
export type {
  Router,
  RouterInit,
  RouterState,
  RouterSubscriber,
  Navigation,
  NavigateOptions,
  RevalidateOptions,
  ClientRoute,
  ClientLoaderFunction,
  LoaderFunctionArgs,
  ShouldRevalidateFunction,
  ShouldRevalidateFunctionArgs,
  Blocker,
  BlockerFunction,
  GetScrollRestorationKeyFunction,
  NavigationTrigger,
  RouterDataRequestEvent,
  RouterEvent,
  RouterLoaderEvent,
  RouterNavigationEvent,
  RouterModuleSpan,
  RouterObserver,
  RouterPendingEvent,
  RouterPrefetchEvent,
  RouterRenderEvent,
} from './client/router.js';
export { applyScroll } from './client/scroll.js';
export type { ScrollState } from './client/scroll.js';
export { hydrate } from './client/hydrate.js';
export type { HydrateOptions } from './client/hydrate.js';
export { readHydrationData, isStaticBuild } from './client/hydration.js';
export type { HydrationData } from './hydration/global.js';
export {
  createDataStrategy,
  markServerLoader,
  isServerLoader,
  REDIRECT_RELOAD_HEADER,
  REDIRECT_REPLACE_HEADER,
} from './client/data-strategy.js';
export type {
  DataStrategy,
  DataStrategyArgs,
  DataStrategyMatch,
  DataStrategyOptions,
  DataStrategyResult,
} from './client/data-strategy.js';
export { dataRequestUrl } from './model/data-protocol.js';
export type { DataRedirect } from './model/data-protocol.js';
