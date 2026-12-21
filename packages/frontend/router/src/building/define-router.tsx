import { DefaultLayout } from '../model/default-layout.js';
import { RouterProps, PageComponent } from '../model/types.js';
import { RouterComponent } from '../model/router-component.js';
import { RouteNode } from './flat-routes.js';

/**
 * This function adds metadata to a router
 * @param option
 * @returns
 */
export const defineRouter = (option: RouterProps) => {
  const {
    imports,
    layout,
    pages,
    loaderComponent,
    notFoundComponent,
    useParentLayout,
  } = option;

  return async (Router: new () => RouterComponent) => {
    // Create router
    const router = new Router();

    // List of pages component
    const pageComponentList: Array<PageComponent | RouteNode> = [];

    for (let p of pages ?? []) {
      // Check if p is an array
      if (Array.isArray(p)) {
        for (let page of p) {
          if ((page as RouteNode).source) {
            pageComponentList.push(page as RouteNode);

            continue;
          }

          // When p is a MDXPageComponent
          // the "type" property holds the "MDXPageComponent" value, coming from @rasenganjs/mdx plugin
          if (isMDXPage(page as { type: string; [key: string]: any })) {
            const Page = await convertMDXPageToPageComponent(
              page as { type: string; [key: string]: any }
            );

            pageComponentList.push(Page);
          } else {
            pageComponentList.push(page as PageComponent);
          }
        }

        continue;
      }

      if ((p as RouteNode).source) {
        pageComponentList.push(p as RouteNode);

        continue;
      }

      // When p is a MDXPageComponent
      // type property holds the "MDXPageComponent" value, coming from @rasenganjs/mdx plugin
      if (isMDXPage(p as { type: string; [key: string]: any })) {
        const Page = await convertMDXPageToPageComponent(
          p as { type: string; [key: string]: any }
        );

        pageComponentList.push(Page);
      } else {
        pageComponentList.push(p as PageComponent);
      }
    }

    let routers = await Promise.all(imports ?? []);

    // Set properties
    router.routers = routers;
    router.layout = layout || DefaultLayout;
    router.pages = pageComponentList;
    router.loaderComponent = loaderComponent || (() => null);
    router.notFoundComponent = notFoundComponent;
    router.useParentLayout = useParentLayout ?? true;

    return router;
  };
};

/**
 * This function helps to convert the data provided by @rasenganjs/mdx into a PageComponent component
 * The MDXPage arg has to follow exactly the type returned by the @rasenganjs/mdx plugin
 * @param MDXPage
 * @returns
 */
export const convertMDXPageToPageComponent = async (MDXPage: {
  type: string;
  [key: string]: any;
}) => {
  const Page: PageComponent = () => {
    return (
      <MDXPage.Renderer
        config={MDXPage.config}
        toc={MDXPage.toc}
        raw={MDXPage.raw}
      >
        {MDXPage.Content}
      </MDXPage.Renderer>
    );
  };

  Page.path = MDXPage.metadata.path;
  Page.metadata = MDXPage.metadata.metadata;

  return Page;
};

export const isMDXPage = (
  page: { type: string; [key: string]: any } | PageComponent<any>
) => {
  // Check if page is a MDX Page Component or not
  if (page.type === 'MDXPageComponent') {
    return true;
  }

  return false;
};
