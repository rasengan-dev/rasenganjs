// Moved from `rasengan` (routing/components/index.tsx) by RFC-0018, ticket 13.
import type { RasenganPageComponentProps } from '../../model/types.js';
import { useParams } from '../hooks.js';

/** Renders a page with the props of its loader and the parameters of its route. */
export const RasenganPageComponent = ({
  page: Page,
  data,
}: RasenganPageComponentProps) => {
  const props = data.props ?? {};
  const params = useParams();
  return <Page {...props} params={params} />;
};

/** Shown when no page answers the URL. */
export const NotFoundPageComponent = () => {
  return (
    <section
      style={{
        display: 'flex',
        flexDirection: 'row',
        justifyContent: 'center',
        alignItems: 'center',
        height: '100vh',
        width: '100vw',
        gap: 10,
      }}
    >
      <h1 style={{ fontSize: '18px', fontWeight: 'normal' }}>404</h1>
      <span
        style={{
          height: '20px',
          borderRightWidth: '1px',
          borderRightStyle: 'solid',
          borderRightColor: '#ccc',
        }}
      ></span>
      <p style={{ fontSize: '18px' }}>Page not found</p>
    </section>
  );
};
