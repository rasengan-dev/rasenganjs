import { describe, expect, it } from 'vitest';
import { renderToReadableStream } from 'react-dom/server.edge';
import { createHydrationScripts } from '../../server.js';
import { readHydrationData } from '../../client.js';
import { RouteErrorResponse } from '../../index.js';
import { escapeScript } from '../../hydration/global.js';

/** Renders the hydration scripts to HTML, as React streams them. */
async function renderScripts(
  ...args: Parameters<typeof createHydrationScripts>
): Promise<string> {
  const HydrationScripts = createHydrationScripts(...args);
  const stream = await renderToReadableStream(
    <html>
      <body>
        <HydrationScripts nonce="abc" />
      </body>
    </html>
  );
  await stream.allReady;
  return new Response(stream).text();
}

/** Runs the inline scripts of a page against a fake window, in order. */
function runScripts(html: string): Record<string, unknown> {
  const window: Record<string, unknown> = {};
  const scripts = [...html.matchAll(/<script[^>]*>([\s\S]*?)<\/script>/g)];
  for (const [, code] of scripts) {
    // React's own scripts move streamed boundaries in the DOM: not needed here
    if (!code.includes('__rasenganHydration')) continue;
    new Function('window', code)(window);
  }
  return window;
}

describe('hydration scripts', () => {
  it('carry the loader data and errors through turbo-stream', async () => {
    const date = new Date('2026-12-21T00:00:00Z');
    const html = await renderScripts({
      loaderData: { '/': { props: { date, tags: new Set(['a']) } } },
      errors: { layout: new RouteErrorResponse(404, 'Not Found', 'gone') },
    });

    const data = (await readHydrationData(runScripts(html)))!;

    const props = (data.loaderData['/'] as any).props;
    expect(props.date).toBeInstanceOf(Date);
    expect(props.date.getTime()).toBe(date.getTime());
    expect(props.tags).toEqual(new Set(['a']));
    expect(data.errors!.layout).toBeInstanceOf(RouteErrorResponse);
  });

  it('stream a promise that settles after the first chunk', async () => {
    let resolve!: (value: string) => void;
    const later = new Promise<string>((r) => (resolve = r));
    const htmlPromise = renderScripts({
      loaderData: { '/': { props: { later } } },
      errors: null,
    });
    setTimeout(() => resolve('done'), 10);

    const data = (await readHydrationData(runScripts(await htmlPromise)))!;

    await expect((data.loaderData['/'] as any).props.later).resolves.toBe(
      'done'
    );
  });

  it('sanitize errors of promises that reject later', async () => {
    const html = await renderScripts(
      {
        loaderData: { '/': { later: Promise.reject(new Error('secret')) } },
        errors: null,
      },
      { sanitizeErrors: true }
    );

    expect(html).not.toContain('secret');
    const data = (await readHydrationData(runScripts(html)))!;
    await expect((data.loaderData['/'] as any).later).rejects.toThrow(
      'Unexpected Server Error'
    );
  });

  it('escape what could close the script, and carry the nonce', async () => {
    const html = await renderScripts({
      loaderData: { '/': '</script><script>alert(1)</script>&\u2028' },
      errors: null,
    });

    expect(html).not.toContain('</script><script>alert');
    expect(html).not.toContain('\u2028');
    const ours = [
      ...html.matchAll(/(<script[^>]*>)[^<]*__rasenganHydration/g),
    ].map(([, tag]) => tag);
    expect(ours.length).toBeGreaterThan(1);
    for (const tag of ours) expect(tag).toContain('nonce="abc"');
    const data = (await readHydrationData(runScripts(html)))!;
    expect(data.loaderData['/']).toBe(
      '</script><script>alert(1)</script>&\u2028'
    );
  });

  it('read nothing when the page holds no hydration data', async () => {
    expect(await readHydrationData({})).toBeNull();
  });
});

describe('escapeScript()', () => {
  it('escapes <, >, &, U+2028 and U+2029', () => {
    expect(escapeScript('<>&\u2028\u2029')).toBe(
      '\\u003c\\u003e\\u0026\\u2028\\u2029'
    );
  });
});
