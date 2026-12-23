import { describe, it, expect } from 'vitest';
import {
  escapeScript,
  renderErrorPage,
} from '../../../entries/server/error-template.js';

describe('renderErrorPage', () => {
  it('embeds the error message, name and stack as a serialized window global', () => {
    const error = new Error('boom');
    error.name = 'CustomError';

    const html = renderErrorPage(error);

    expect(html).toContain('window.__RASENGAN_SSR_ERROR__');
    expect(html).toContain('"message":"boom"');
    expect(html).toContain('"name":"CustomError"');
    expect(html).toContain(escapeScript(JSON.stringify(error.stack)));
  });

  it('falls back to a plain string message and undefined stack/name for a non-Error throw', () => {
    const html = renderErrorPage('just a string');

    expect(html).toContain('"message":"just a string"');
    expect(html).toContain('"name":"Error"');
    expect(html).not.toContain('"stack":"');
  });

  it('renders a full HTML document (doctype-prefixed, from renderToString)', () => {
    const html = renderErrorPage(new Error('x'));
    expect(html.startsWith('<!DOCTYPE html>')).toBe(true);
    expect(html).toContain('<html');
  });

  it('includes a client bootstrap script pointing at /src/index', () => {
    const html = renderErrorPage(new Error('x'));
    expect(html).toContain('src="/src/index"');
  });

  it('sets the error in a classic script, before any module script runs', () => {
    const html = renderErrorPage(new Error('x'));
    expect(html).toMatch(/<script>window\.__RASENGAN_SSR_ERROR__/);
  });

  it('escapes what could close the script or break its line', () => {
    const html = renderErrorPage(new Error('</script> & \u2028'));
    expect(html).toContain('\\u003c/script\\u003e \\u0026 \\u2028');
  });
});
