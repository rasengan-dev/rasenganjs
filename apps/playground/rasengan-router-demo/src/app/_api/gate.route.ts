import type { Context } from 'rasengan/server';

// A pretend sign-in: the cookie is not a secret and protects nothing real.
const cookie = (value: string, maxAge: number) =>
  `gate=${value}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAge}`;

// POST /api/gate: open the gate
export async function POST(_ctx: Context) {
  return new Response(null, {
    status: 204,
    headers: { 'Set-Cookie': cookie('open', 3600) },
  });
}

// DELETE /api/gate: close it
export async function DELETE(_ctx: Context) {
  return new Response(null, {
    status: 204,
    headers: { 'Set-Cookie': cookie('', 0) },
  });
}
