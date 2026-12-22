import type { DevtoolsBridge } from './bridge.js';

/**
 * Shows the devtools over the page, and returns the function that removes
 * them. Nothing to see yet: the interface comes with RFC-0019, ticket 06.
 */
export function mountDevtools(_bridge: DevtoolsBridge): () => void {
  return () => {};
}
