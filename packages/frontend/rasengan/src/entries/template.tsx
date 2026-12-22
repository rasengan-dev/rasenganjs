import React, { JSX, useMemo } from 'react';
import {
  generateMetadata,
  type Metadata,
  type MetadataWithoutTitleAndDescription,
  type RootComponentProps,
} from '@rasenganjs/router';
import { RootElement } from './tree-position.js';

/**
 * App component that represent the entry point of the application
 */
export const RootComponent = ({
  Router, // Client Router
  children = undefined, // Static Router for SSR when provided
}: RootComponentProps) => {
  // Return children if they exist
  if (children) return children; // For the SSR

  if (!Router) return null;

  return <Router />;
};

/**
 * Head component
 * @params data - Helmet context
 * @returns
 */
export const HeadComponent = ({
  metadata,
  assets = [],
  children = undefined,
}: {
  metadata: {
    page: Metadata;
    layout: MetadataWithoutTitleAndDescription;
  };
  assets?: JSX.Element[];
  children?: React.ReactNode;
  bootstrap?: string;
  styles?: string;
}) => {
  // Generate meta tags
  const metaTags = React.useMemo(() => {
    const metadatas = [];

    if (metadata) {
      if (metadata.page) metadatas.push(metadata.page);
      if (metadata.layout) metadatas.push(metadata.layout);
    }

    return generateMetadata(metadatas);
  }, [metadata]);

  const { title, description } = useMemo(() => {
    if (!metadata) return { title: 'Rasengan', description: '' };

    const title = metadata.page.title;
    const description = metadata.page.description;

    return { title, description };
  }, [metadata]);

  return (
    <head>
      <meta name="generator" content="Rasengan.js"></meta>
      {metaTags}

      {assets}

      <title>{title}</title>
      <meta name="description" content={description} data-rg="true" />

      {children}
    </head>
  );
};

/**
 * Body component
 */
export const BodyComponent = ({
  children = undefined,
  asChild = false,
  AppContent = undefined,
  hydrationScripts = undefined,
}: {
  children?: React.ReactNode;
  asChild?: boolean;
  AppContent?: React.ReactNode;
  /**
   * The hydration data in inline scripts (RFC-0018, ticket 07), after the root
   * element so that the browser does not hydrate them.
   */
  hydrationScripts?: React.ReactNode;
}) => {
  return (
    <body>
      <noscript
        dangerouslySetInnerHTML={{
          __html: `<b>Enable JavaScript to run this app.</b>`,
        }}
      />

      {asChild && AppContent ? (
        <RootElement>{AppContent}</RootElement>
      ) : (
        <div id="root"></div>
      )}

      {hydrationScripts}

      {children}
    </body>
  );
};

/**
 * Scripts component
 */
export const ScriptComponent = ({
  children = undefined,
}: {
  children?: React.ReactNode;
}) => {
  return <React.Fragment>{children}</React.Fragment>;
};
