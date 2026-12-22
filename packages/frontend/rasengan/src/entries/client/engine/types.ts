import type { FunctionComponent } from 'react';
import type { RouterComponent } from '@rasenganjs/router';

export interface ClientRouterOptions {
  /** A single-page application: no server answers data requests. */
  isSpaMode: boolean;
  /** Load the modules of the current page before the first render. */
  preload: boolean;
  /** Development: errors go to the error overlay. */
  devMode: boolean;
}

/** Starts the routing engine in the browser, and gives the component that renders it. */
export type CreateClientRouter = (
  router: RouterComponent,
  options: ClientRouterOptions
) => Promise<FunctionComponent>;
