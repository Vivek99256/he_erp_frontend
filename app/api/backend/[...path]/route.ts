import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';
import { backendFetch, backendLive, SESSION_COOKIE, TOKEN_COOKIE } from '@/lib/backend';

/**
 * Read-only proxy to Laravel /api/v1 for the browser. Only allow-listed endpoints pass; the bearer token is added here
 * from the httpOnly cookie. Laravel still authorises and scopes every request itself.
 */
export const dynamic = 'force-dynamic';
const ALLOWED = [/^dashboard\/summary$/, /^students$/];

export async function GET(req: Request, ctx: { params: Promise<{ path: string[] }> }) {
  if (!backendLive) return NextResponse.json({ error: { code: 'demo', message: 'No backend is configured.' } }, { status: 404 });
  const path = (await ctx.params).path.join('/');
  if (!ALLOWED.some((re) => re.test(path))) return NextResponse.json({ error: { code: 'not_found', message: 'Unknown endpoint.' } }, { status: 404 });
  const token = (await cookies()).get(TOKEN_COOKIE)?.value;
  if (!token) return NextResponse.json({ error: { code: 'unauthenticated', message: 'Sign in required.' } }, { status: 401 });

  let r;
  try { r = await backendFetch(path, { token, search: new URL(req.url).search }); }
  catch { return NextResponse.json({ error: { code: 'unreachable', message: 'Cannot reach the server.' } }, { status: 502 }); }
  const res = NextResponse.json(r.json ?? { error: { code: 'bad_response', message: 'Unexpected server response.' } }, { status: r.json ? r.status : 502 });
  if (r.status === 401) for (const name of [SESSION_COOKIE, TOKEN_COOKIE]) res.cookies.set(name, '', { httpOnly: true, path: '/', maxAge: 0 });
  return res;
}
