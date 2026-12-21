// The browser engine: history, navigation, loading and hydration (RFC-0018, section 1).
// Hydration data and data requests only, until the later tickets of
// docs/tickets/rfc-0018/ fill it.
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
