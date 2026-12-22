import type { ReactNode } from 'react';
import { ErrorBoundaryFallback } from './ErrorBoundaryFallback.js';
import { ErrorOverlay } from './ErrorOverlay.js';

interface Props {
  children: ReactNode;
  devMode: boolean;
}

export function ErrorOverlayProvider({ children, devMode }: Props) {
  // The errors are recorded by the bridge, installed before the application
  // by `virtual:rasengan/devtools` (RFC-0019, ticket 03).
  //
  // Two children in every mode: `TemplateLayout` renders as many on the server,
  // so that `useId()` gives the same identifiers
  return (
    <>
      <ErrorBoundaryFallback>{children}</ErrorBoundaryFallback>
      {devMode && <ErrorOverlay />}
    </>
  );
}
