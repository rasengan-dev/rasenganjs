// Type tests of an application that filled `Register` (register.d.ts). They
// run with `pnpm typecheck`: a line under `@ts-expect-error` must not compile.
import { href, Link } from 'framework';
import type { PathOf } from '@rasenganjs/router';
import {
  Navigate,
  NavLink,
  useLoaderData,
  useNavigate,
  useParams,
  useRouteLoaderData,
  useSearchParams,
} from '@rasenganjs/router/react';
import type { loader } from './pages/user';

type Equal<A, B> =
  (<T>() => T extends A ? 1 : 2) extends <T>() => T extends B ? 1 : 2
    ? true
    : false;
function check<_T extends true>() {}

// The paths of a pattern
check<Equal<PathOf<'/'>, '/'>>();
check<Equal<PathOf<'/users/:id'>, `/users/${string}`>>();
check<Equal<PathOf<'/a/:b?/c'>, '/a/c' | `/a/${string}/c`>>();
check<Equal<PathOf<'/a/edit?'>, '/a' | '/a/edit'>>();
check<Equal<PathOf<'/docs/*'>, '/docs' | `/docs/${string}`>>();
check<Equal<PathOf<'/feed/:name.xml'>, `/feed/${string}.xml`>>();

// href()
const id = 42;
check<Equal<ReturnType<typeof userPath>, `/users/${string}`>>();
function userPath() {
  return href('/users/:id', { id });
}
href('/');
href('/about');
href('/blog/:year?');
href('/blog/:year?', { year: '2026' });
href('/docs/*', { '*': 'a/b' });
// @ts-expect-error: not a page
href('/missing');
// @ts-expect-error: a static path takes no params
href('/about', {});
// @ts-expect-error: the params are missing
href('/users/:id');
// @ts-expect-error: a param is missing
href('/users/:id/posts/:post', { id: '1' });
// @ts-expect-error: not a param of the page
href('/blog/:year?', { month: '1' });

// Links
export const links = (
  <>
    <Link to="/" />
    <Link to="/about?tab=a#team" />
    <Link to="/users/42" />
    <Link to={`/users/${id}`} />
    <Link to={href('/users/:id', { id })} />
    <Link to={href('/blog/:year?')} />
    <Link to="/blog" />
    <Link to="/shop/_/cart" />
    <Link to="/settings" />
    <Link to="/settings/edit" />
    <Link to="/docs" />
    <Link to="/docs/a/b" />
    <Link to="?page=2" />
    <Link to="#top" />
    <Link to=".." />
    <Link to="../about" />
    <Link to="./edit" />
    <Link to="https://rasengan.dev" />
    <Link to="mailto:a@b.c" />
    <Link to={{ pathname: '/about', search: '?a=1' }} />
    {/* @ts-expect-error: not a page */}
    <Link to="/user/42" />
    {/* @ts-expect-error: not a page */}
    <Link to="/abouts" />
    {/* @ts-expect-error: a relative path is written with its dots */}
    <Link to="about" />
    {/* @ts-expect-error: a scheme a link does not take */}
    <Link to="javascript:alert(1)" />
    {/* @ts-expect-error: not a page */}
    <Link to={{ pathname: '/user/42' }} />
    <NavLink to="/users/42">User</NavLink>
    {/* @ts-expect-error: not a page */}
    <NavLink to="/user/42">User</NavLink>
    <Navigate to="/about" />
    {/* @ts-expect-error: not a page */}
    <Navigate to="/abouts" />
    {/* @ts-expect-error: a navigation stays in the application */}
    <Navigate to="https://rasengan.dev" />
  </>
);

export function Hooks() {
  const navigate = useNavigate();
  void navigate('/users/42');
  void navigate(-1);
  void navigate('/about?x=1', { replace: true });
  // @ts-expect-error: not a page
  void navigate('/user/42');
  // @ts-expect-error: a navigation stays in the application
  void navigate('https://rasengan.dev');

  const [, setSearchParams] = useSearchParams();
  void setSearchParams({ any: 'thing' });

  const user = useParams<'/users/:id'>();
  check<Equal<typeof user, Readonly<{ id: string }>>>();
  check<Equal<typeof user.id, string>>();
  const year = useParams<'/blog/:year?'>().year;
  check<Equal<typeof year, string | undefined>>();
  const loose = useParams();
  check<Equal<typeof loose.anything, string | undefined>>();
  // @ts-expect-error: not a page
  useParams<'/missing'>();

  const data = useLoaderData<typeof loader>();
  check<Equal<typeof data.props.joined, Date>>();
  check<Equal<typeof data.props.format, undefined>>();

  const route = useRouteLoaderData('users/[id]');
  check<Equal<NonNullable<typeof route>['props']['joined'], Date>>();
  const typed = useRouteLoaderData<typeof loader>('about');
  check<Equal<NonNullable<typeof typed>['props']['joined'], Date>>();
  const none = useRouteLoaderData('about');
  check<Equal<typeof none, unknown>>();
  // @ts-expect-error: not a route
  useRouteLoaderData('users/[ids]');
}
