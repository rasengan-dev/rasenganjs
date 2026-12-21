// The browser engine: history, navigation, loading and hydration (RFC-0018, section 1).
// History and navigation state (ticket 11), hydration data and data requests;
// loading comes with ticket 12.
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
export { createRouter, IDLE_NAVIGATION } from './client/router.js';
export type {
  Router,
  RouterInit,
  RouterState,
  RouterSubscriber,
  Navigation,
  NavigateOptions,
} from './client/router.js';
export { readHydrationData, isStaticBuild } from './client/hydration.js';
export type { HydrationData } from './hydration/global.js';
export {
  createDataStrategy,
  markServerLoader,
  isServerLoader,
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
