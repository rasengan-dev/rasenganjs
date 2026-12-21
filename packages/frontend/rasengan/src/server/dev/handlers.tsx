import { html as htmlResponse } from '@rasenganjs/futon';
import { AppConfig } from '../../core/config/type.js';
import { ModuleRunner } from 'vite/module-runner';
import { renderToString } from '../node/rendering.js';
import { TemplateLayout } from '../../entries/server/index.js';

/**
 * Render the SPA shell (no SSR — `config.ssr === false`).
 * @param runner
 * @param options
 * @returns
 */
export async function handleSpaModeRequest(
  runner: ModuleRunner,
  options: { rootPath: string; __dirname: string; config: AppConfig }
): Promise<Response> {
  // Import Template
  const Template = (await runner.import(`${options.rootPath}/src/template`))
    .default;

  // Convert TemplateLayout to string
  const html = renderToString(
    <TemplateLayout Template={Template} isSpaMode={true} />
  );

  return htmlResponse(html, { status: 200 });
}
