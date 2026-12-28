import { NextResponse } from 'next/server';
import { backendFetch, backendLive, SESSION_COOKIE, signInCookies, visitorHeaders } from '@/lib/backend';

/** Live login keeps the Laravel JWT in an HttpOnly cookie. */
export async function POST(req: Request) {
  // a form on another site cannot send JSON, so it cannot sign this browser in to somebody else's account
  if (!req.headers.get('content-type')?.startsWith('application/json')) return NextResponse.json({ success: false, message: 'Unsupported request' }, { status: 415 });
  const { username, password } = (await req.json().catch(() => ({}))) as { username?: string; password?: string };
  if (!username || !password) return NextResponse.json({ success: false, message: 'Enter your username or email and password.', errors: { username: !username ? ['Enter your username or email'] : [], password: !password ? ['Enter your password'] : [] } }, { status: 422 });

  if (!backendLive) {
    if (password.length < 6) return NextResponse.json({ success: false, message: 'Enter your username and a password of at least 6 characters.', errors: { password: ['Minimum 6 characters'] } }, { status: 422 });
    const res = NextResponse.json({ success: true, message: 'Signed in (demo)', data: { username } });
    res.cookies.set(SESSION_COOKIE, 'demo', { httpOnly: true, sameSite: 'lax', path: '/', maxAge: 60 * 60 * 8 });
    return res;
  }

  let r;
  try { r = await backendFetch('auth/login', { method: 'POST', body: { username, password }, headers: visitorHeaders(req) }); }
  catch (error) {
    const cause = error instanceof Error ? error.cause : undefined;
    const code = cause && typeof cause === 'object' && 'code' in cause ? cause.code : undefined;
    const message = code === 'CERT_HAS_EXPIRED'
      ? 'The sign-in server’s SSL certificate has expired. Please contact your administrator.'
      : 'Cannot reach the server. Check that the backend is running and try again.';
    return NextResponse.json({ success: false, message }, { status: 502 });
  }
  if (r.status === 429) return NextResponse.json({ success: false, message: 'Too many sign-in attempts. Please wait a minute and try again.' }, { status: 429 });
  if (!r.ok || !r.json?.data?.token) return NextResponse.json({ success: false, message: r.json?.error?.message ?? 'Sign in failed. Try again.', errors: r.json?.error?.fields }, { status: r.status >= 400 ? r.status : 502 });

  const res = NextResponse.json({ success: true, message: 'Signed in', data: { username } });
  signInCookies(res, r.json.data.token, r.json.data.expires_at);
  return res;
}
