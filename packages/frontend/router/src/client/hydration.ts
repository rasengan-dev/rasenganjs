// Reading the hydration data in the browser (RFC-0018, section 7): the
// turbo-stream the server wrote in inline scripts, decoded before hydration.

import { decode } from '../turbo-stream/decode.js';
import {
  HYDRATION_GLOBAL,
  type HydrationData,
  type HydrationGlobal,
} from '../hydration/global.js';

/**
 * Decodes the hydration data the server wrote in the page. Resolves as soon as
 * the first chunk is read: promises returned by loaders settle as the rest of
 * the stream arrives. Resolves to `null` when the page holds none (a
 * single-page application, an error page).
 */
export async function readHydrationData(
  target: object = globalThis
): Promise<HydrationData | null> {
  const hydration = (target as Record<string, unknown>)[HYDRATION_GLOBAL] as
    Partial<HydrationGlobal> | undefined;
  if (!hydration?.stream) return null;

  const { value } = await decode<HydrationData>(hydration.stream);
  return value;
}

/**
 * Whether the page was generated at build time (RFC-0018, ticket 10): its
 * hydration data says so. The site may then have no server, only the `.data`
 * files written next to each page.
 */
export function isStaticBuild(target: object = globalThis): boolean {
  const hydration = (target as Record<string, unknown>)[HYDRATION_GLOBAL] as
    Partial<HydrationGlobal> | undefined;
  return hydration?.static === true;
}
