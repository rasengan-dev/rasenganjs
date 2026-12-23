// Hydration data written in the page as React renders it (RFC-0018, section 7,
// Decision 0027): the turbo-stream of the loaders' outcome goes into inline
// scripts, one per chunk, each in a Suspense boundary of its own, so that a
// promise a loader returns settles in the browser when it settles on the
// server. Adapted from React Router 8.5.5
// (packages/react-router/lib/dom/ssr/single-fetch.tsx, StreamTransfer),
// published under the MIT license; the notice is in THIRD_PARTY_NOTICES.md.

import { Fragment, Suspense, use, type FunctionComponent } from 'react';
import { encode } from '../turbo-stream/encode.js';
import {
  escapeScript,
  HYDRATION_GLOBAL,
  type HydrationData,
} from '../hydration/global.js';

/** The props of the hydration scripts. */
export interface HydrationScriptsProps {
  /** The nonce of the content security policy, written on every script. */
  nonce?: string;
}

/** The hydration scripts of one page, ready to render once. */
export type HydrationScriptsComponent =
  FunctionComponent<HydrationScriptsProps>;

export interface HydrationScriptsOptions {
  /** Replaces errors, including those of promises that reject later. */
  sanitizeErrors?: boolean;
  /** Rejects the pending promises when it aborts: the request's signal. */
  signal?: AbortSignal;
  /**
   * Marks the page as generated at build time (RFC-0018, ticket 10): the
   * browser then fetches the static `.data` file of each page.
   */
  staticBuild?: boolean;
}

type Chunk = { done: boolean; text: string };

// Creates the stream the following scripts write to, before any of them runs
const bootstrap =
  `window.${HYDRATION_GLOBAL}={};` +
  `window.${HYDRATION_GLOBAL}.stream=new ReadableStream({start(c){window.${HYDRATION_GLOBAL}.controller=c}})` +
  `.pipeThrough(new TextEncoderStream());`;

/**
 * The hydration scripts of a page: render the component returned, once, in the
 * document, outside the element the browser hydrates. The stream is encoded
 * when the component first renders.
 */
export function createHydrationScripts(
  data: HydrationData,
  options: HydrationScriptsOptions = {}
): HydrationScriptsComponent {
  let chunks: Promise<Chunk>[] | undefined;
  let reader: ReadableStreamDefaultReader<Uint8Array> | undefined;
  const decoder = new TextDecoder();

  // The chunk at `index`, read once, whatever the number of renders
  function chunk(index: number): Promise<Chunk> {
    if (!chunks) {
      chunks = [];
      reader = encode(data, {
        signal: options.signal,
        sanitizeErrors: options.sanitizeErrors,
      }).getReader();
    }
    for (let i = chunks.length; i <= index; i++) {
      const previous = chunks[i - 1] ?? Promise.resolve(undefined);
      chunks[i] = previous.then(async () => {
        const result = await reader!.read();
        return {
          done: result.done,
          text: result.value
            ? decoder.decode(result.value, { stream: true })
            : '',
        };
      });
    }
    return chunks[index];
  }

  function ChunkScript({ index, nonce }: { index: number; nonce?: string }) {
    const { done, text } = use(chunk(index));

    const write = text ? (
      <script
        nonce={nonce}
        dangerouslySetInnerHTML={{
          __html: `window.${HYDRATION_GLOBAL}.controller.enqueue(${escapeScript(JSON.stringify(text))});`,
        }}
      />
    ) : null;

    if (done) {
      return (
        <Fragment>
          {write}
          <script
            nonce={nonce}
            dangerouslySetInnerHTML={{
              __html: `window.${HYDRATION_GLOBAL}.controller.close();`,
            }}
          />
        </Fragment>
      );
    }

    return (
      <Fragment>
        {write}
        <Suspense>
          <ChunkScript index={index + 1} nonce={nonce} />
        </Suspense>
      </Fragment>
    );
  }

  const start = options.staticBuild
    ? `${bootstrap}window.${HYDRATION_GLOBAL}.static=true;`
    : bootstrap;

  return function HydrationScripts({ nonce }: HydrationScriptsProps) {
    return (
      <Fragment>
        <script nonce={nonce} dangerouslySetInnerHTML={{ __html: start }} />
        <Suspense>
          <ChunkScript index={0} nonce={nonce} />
        </Suspense>
      </Fragment>
    );
  };
}
