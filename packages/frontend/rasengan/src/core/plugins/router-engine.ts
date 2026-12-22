// The routing engine chosen at build time (RFC-0018, ticket 15): with
// `sageMode.router: 'rasengan'`, each `engine/react-router` module of `rasengan`
// is read from its `engine/rasengan` neighbour, so that a bundle holds one
// engine only. Ticket 16 removes this file with React Router.
import type { Plugin, UserConfig } from 'vite';
import type { RouterEngine } from '../config/type.js';

export const ROUTER_ENGINES: readonly RouterEngine[] = [
  'react-router',
  'rasengan',
];

/** The environment variable that sets the engine when the configuration does not. */
export const ROUTER_ENGINE_VARIABLE = 'RASENGAN_ROUTER';

/** The engine of an application: its configuration, then the environment, then React Router. */
export function resolveRouterEngine(configured?: string): RouterEngine {
  const engine =
    configured ?? (process.env[ROUTER_ENGINE_VARIABLE] || 'react-router');
  if (!ROUTER_ENGINES.includes(engine as RouterEngine)) {
    throw new Error(
      `[rasengan] Unknown router "${engine}": set sageMode.router (or ${ROUTER_ENGINE_VARIABLE}) to ${ROUTER_ENGINES.map((name) => `"${name}"`).join(' or ')}.`
    );
  }
  return engine as RouterEngine;
}

const engineModule = /^(\.{1,2}\/(?:.*\/)?engine\/)react-router\.js$/;

function switchEngine(): Plugin {
  return {
    name: 'vite-plugin-rasengan-router-engine',
    enforce: 'pre',
    resolveId(source, importer) {
      const match = engineModule.exec(source);
      if (!match || !importer) return null;
      return this.resolve(`${match[1]}rasengan.js`, importer, {
        skipSelf: true,
      });
    },
  };
}

/** The Vite plugins of an engine: none for React Router, what `rasengan` imports as written. */
export function routerEnginePlugins(engine: RouterEngine): Plugin[] {
  if (engine !== 'rasengan') return [];

  // The packages that read the engine through `rasengan` go through Vite on the
  // server too: left to Node, they would load the default one
  const noExternal = ['rasengan', '@rasenganjs/router', '@rasenganjs/i18n'];

  return [
    {
      ...switchEngine(),
      config(): UserConfig {
        return {
          // Dependencies are bundled apart in development
          optimizeDeps: { rolldownOptions: { plugins: [switchEngine()] } },
          environments: {
            ssr: { resolve: { noExternal } },
            ssg: { resolve: { noExternal } },
          },
        };
      },
    },
  ];
}
