import React, { FunctionComponent, JSX } from 'react';
import {
  BodyComponent,
  HeadComponent,
  RootComponent,
  ScriptComponent,
} from '../template.js';
import { AppProps } from '../../core/types.js';
import {
  Metadata,
  MetadataWithoutTitleAndDescription,
  TemplateProps,
} from '@rasenganjs/router';
import { isServerMode, ServerMode } from '../../server/runtime/mode.js';
import { ErrorBoundaryFallback } from '../../error-overlay/ErrorBoundaryFallback.js';

/** The virtual module of the devtools, given by `devtoolsPlugin()`. */
const DEVTOOLS_SCRIPT = '/@id/virtual:rasengan/devtools';

export const TemplateLayout = ({
  StaticRouterComponent,
  metadata,
  assets,
  App,
  Template,
  isSpaMode = false,
  hydrationScripts,
}: {
  StaticRouterComponent?: React.ReactNode;
  metadata?: {
    page: Metadata;
    layout: MetadataWithoutTitleAndDescription;
  };
  assets?: JSX.Element[];
  App?: FunctionComponent<AppProps>;
  Template: FunctionComponent<TemplateProps>;
  isSpaMode?: boolean;
  /** The hydration data of the page in inline scripts, given by the router. */
  hydrationScripts?: React.ReactNode;
}) => {
  // inject vite refresh script to avoid "React refresh preamble was not loaded"
  let viteScripts = <React.Fragment></React.Fragment>;
  let otherScripts = <React.Fragment></React.Fragment>;

  if (
    isServerMode(process.env.NODE_ENV) &&
    process.env.NODE_ENV === ServerMode.Development
  ) {
    const refreshScript = `
      import RefreshRuntime from "/@react-refresh"
      RefreshRuntime.injectIntoGlobalHook(window)
      window.$RefreshReg$ = () => {}
      window.$RefreshSig$ = () => (type) => type
      window.__vite_plugin_react_preamble_installed__ = true
    `;

    // The devtools come first (RFC-0019, section 2): their bridge records the
    // errors of the application from its first module on. Their module imports
    // the client of Vite, so that both run in one step: between two module
    // scripts, the browser may already handle the error Vite sends when a
    // module of the application cannot be transformed. The interface loads
    // once the document is parsed, after the refresh preamble.
    //
    // The entry comes after the refresh preamble, as a plain module script:
    // module scripts run in document order once the document is parsed, so
    // the preamble always runs first. An `async` entry (React's
    // `bootstrapModules`) could run before it while a page is still
    // streaming, and fail on `$RefreshSig$`. Production loads its entry the
    // same way, from the manifest.
    viteScripts = (
      <React.Fragment>
        <script type="module" src={DEVTOOLS_SCRIPT} />
        <script type="module" src="/@vite/client" />
        <script
          type="module"
          dangerouslySetInnerHTML={{ __html: refreshScript }}
        />
        {!isSpaMode && <script type="module" src="/src/index" />}
      </React.Fragment>
    );
  }

  // A classic script: it runs while the document is parsed, before the module
  // scripts, the application's entry included, which reads it
  if (isSpaMode) {
    otherScripts = (
      <React.Fragment>
        <script
          dangerouslySetInnerHTML={{
            __html: `window.__RASENGAN_SPA_MODE__=true;`,
          }}
        />

        {!assets && <script type="module" src="/src/index"></script>}
      </React.Fragment>
    );
  } else {
    otherScripts = (
      <React.Fragment>
        <script
          dangerouslySetInnerHTML={{
            __html: `window.__RASENGAN_SPA_MODE__=false;`,
          }}
        />
      </React.Fragment>
    );
  }

  return (
    <Template
      Head={({ children }) => (
        <HeadComponent metadata={metadata} assets={assets}>
          {viteScripts}
          {otherScripts}
          {children}
        </HeadComponent>
      )}
      Body={({ children }) => (
        <BodyComponent
          asChild={App ? true : false}
          hydrationScripts={hydrationScripts}
          AppContent={
            App && (
              // Two children, as in `ErrorOverlayProvider` in the browser:
              // `useId()` depends on their number
              <>
                <ErrorBoundaryFallback>
                  <App Component={(props) => <RootComponent {...props} />}>
                    {StaticRouterComponent}
                  </App>
                </ErrorBoundaryFallback>
                {null}
              </>
            )
          }
        >
          {children}
        </BodyComponent>
      )}
      Script={({ children }) => <ScriptComponent>{children}</ScriptComponent>}
    />
  );
};
