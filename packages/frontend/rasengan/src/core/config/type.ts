import type * as Vite from 'vite';
import { BuildOptions } from '../../server/build';

export interface ServerConfig {
  /**
   * Configure server in development
   */
  development?: {
    /**
     * Port to listen on
     * @default 5320
     */
    port?: number;

    /**
     * Automatically open browser
     * @default false
     */
    open?: boolean;
  };
}

export interface ApiConfig {
  /**
   * Prefix under which all `_api/` routes are mounted (RFC-0008).
   * @default '/api'
   */
  prefix?: string;
}

export interface ViteConfig extends Omit<
  Vite.UserConfig,
  | 'plugins'
  | 'environments'
  | 'appType'
  | 'resolve'
  | 'cacheDir'
  | 'envPrefix'
  | 'builder'
  | 'ssr'
  | 'server'
  | 'build'
  | 'ssrEmitAssets'
  | 'root'
  | 'base'
> {
  plugins?: Vite.Plugin[];
  resolve?: {
    symbole?: string;
    alias?: Array<{
      find: string;
      replacement: string;
    }>;
  };
  build?: {
    external?: string[];
  };
  appType?: 'spa' | 'mpa' | 'custom';
}

/** What matches URLs, navigates and renders routes (RFC-0018). */
export type RouterEngine = 'react-router' | 'rasengan';

export type SageModeConfig = {
  /**
   * ReactCompiler option enable the React Compiler feature, in order to memoize automatically values, functions and react components.
   */
  reactCompiler?:
    | boolean
    | {
        compilationMode: 'annotation';
      };

  /**
   * The routing engine: React Router, or the router of `@rasenganjs/router`
   * (experimental). Without it, the `RASENGAN_ROUTER` environment variable
   * chooses, to try an application without changing its configuration.
   * @default 'react-router'
   */
  router?: RouterEngine;

  /**
   * rsc stands for React Server Component, this option enable all the feature related to RSC and makes rasengan.js becomes a really powerfull framework by leveraging more react features
   */
  // rsc?: boolean;
};

export type AppConfig = {
  /**
   * Target JS runtime for the production SSR build — parameterizes
   * `resolve.conditions` and which Node builtins get externalized for
   * the `ssr`/`ssg` Vite environments (RFC-0007 §5). Only `'node'` is
   * verified working end-to-end today; `'bun'`/`'workerd'` are
   * architecturally unblocked but unverified.
   * @default 'node'
   */
  runtime?: 'node' | 'bun' | 'workerd';

  /**
   * Enable ssr mode
   */
  ssr?: boolean;

  /**
   * Enable pre-rendering or not
   */
  prerender?:
    | boolean
    | {
        routes: string[];
      };

  /**
   * Enable much power by enabling reactCompiler and rsc features
   */
  sageMode?: SageModeConfig;

  /**
   * Configure server
   */
  server?: ServerConfig;

  /**
   * Configure `_api/` file-based API routes (RFC-0008)
   */
  api?: ApiConfig;

  /**
   * Configure Vite
   */
  vite?: ViteConfig;

  /**
   * Configure the app
   */
  redirects?: () => Promise<Redirect[]>;
};

export type OptimizedAppConfig = {
  prerender?: AppConfig['prerender'];
  ssr?: AppConfig['ssr'];
  /** Target JS runtime — read by `@rasenganjs/serve` to pick the matching `@rasenganjs/runtime` adapter. */
  runtime?: AppConfig['runtime'];
  /** `_api/` config (RFC-0008) — undefined when the app has no `_api/` folder. */
  api?: ApiConfig;
  /** The routing engine the build was made for. */
  router?: RouterEngine;
  redirects: Redirect[];
  buildOptions: BuildOptions;
};

export type AppConfigFunction = () => AppConfig;

export type AppConfigFunctionAsync = () => Promise<AppConfig>;

/**
 * Redirect
 */
export type Redirect = {
  /**
   * Source path
   */
  source: string;

  /**
   * Destination path
   */
  destination: string;

  /**
   * Permanent redirect
   */
  permanent?: boolean;
};

// export type ConfigOptions = {
//   mode: 'development' | 'production' | 'test';
//   command: 'serve' | 'build';
//   isSsrBuild?: boolean;
// };
