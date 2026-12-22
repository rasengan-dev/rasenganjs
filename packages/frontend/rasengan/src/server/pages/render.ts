// The render function `rasengan` gives `pages()`, for the engine the
// application chose (RFC-0018, ticket 15).
import type { PageContext } from '@rasenganjs/router/server';
import type { RouterEngine } from '../../core/config/type.js';
import type { RenderStreamFunction } from '../../entries/server/entry.server.js';
import {
  renderWithReactRouter,
  type PageRenderOptions,
} from './react-router-render.js';
import { renderWithRasengan } from './rasengan-render.js';

/** Renders a page that `pages()` prepared, with the application's render entry. */
export function renderPage(
  engine: RouterEngine | undefined,
  page: PageContext,
  render: RenderStreamFunction,
  options?: PageRenderOptions
): Promise<Response> {
  return engine === 'rasengan'
    ? renderWithRasengan(page, render, options)
    : renderWithReactRouter(page, render, options);
}
