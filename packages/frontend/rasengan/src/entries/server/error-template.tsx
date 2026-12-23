import React, { type FunctionComponent } from 'react';
import type { TemplateProps } from '@rasenganjs/router';
import { TemplateLayout } from './index.js';
import { renderToString } from '../../server/node/rendering.js';

const scriptEscapes: Record<string, string> = {
  '&': '\\u0026',
  '>': '\\u003e',
  '<': '\\u003c',
  '\u2028': '\\u2028',
  '\u2029': '\\u2029',
};

/**
 * Escapes JSON for an inline script, as the hydration data is: the text can
 * neither close the script nor break the line it sits on.
 */
export function escapeScript(json: string): string {
  return json.replace(/[&><\u2028\u2029]/g, (char) => scriptEscapes[char]!);
}

/**
 * The page of the development server when it cannot render a page. The
 * application still starts on it, and gives the error to the devtools.
 */
export function renderErrorPage(error: unknown): string {
  const serialized = escapeScript(
    JSON.stringify({
      message: error instanceof Error ? error.message : String(error),
      stack: error instanceof Error ? error.stack : undefined,
      name: error instanceof Error ? error.name : 'Error',
    })
  );

  // A classic script: it runs while the document is parsed, before the entry
  // of the application, a module script that reads it
  const ErrorTemplate: FunctionComponent<TemplateProps> = ({
    Head,
    Body,
    Script,
  }) => (
    <html lang="en">
      <Head>
        <script
          dangerouslySetInnerHTML={{
            __html: `window.__RASENGAN_SSR_ERROR__ = ${serialized};`,
          }}
        />
      </Head>
      <Body>
        <Script>
          <script type="module" src="/src/index" />
        </Script>
      </Body>
    </html>
  );

  return renderToString(
    <TemplateLayout Template={ErrorTemplate} isSpaMode={false} />
  );
}
