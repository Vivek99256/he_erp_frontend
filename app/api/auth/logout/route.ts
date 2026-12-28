import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';
import { backendFetch, backendLive, SESSION_COOKIE, TOKEN_COOKIE } from '@/lib/backend';

/**
 * Clears the browser's cookies either way, but first tells Laravel to invalidate the token itself (security audit
 * finding M6) — without this call the token kept working on the server for up to 12 more hours after "logging out"
 * here only cleared the cookie that held it.
 */
export async function POST() {
  if (backendLive) {
    const token = (await cookies()).get(TOKEN_COOKIE)?.value;
    if (token) {
      try { await backendFetch('auth/logout', { method: 'POST', token }); } catch { /* cookies are cleared below regardless */ }
    }
  }
  const res = NextResponse.json({ success: true, message: 'Signed out', data: null });
  for (const name of [SESSION_COOKIE, TOKEN_COOKIE]) res.cookies.set(name, '', { httpOnly: true, path: '/', maxAge: 0 });
  return res;
}
