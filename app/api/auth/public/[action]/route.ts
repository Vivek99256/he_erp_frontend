import { NextResponse } from 'next/server';
import { backendFetch, backendLive, signInCookies, visitorHeaders } from '@/lib/backend';

/** The calls of the pages before sign-in (forgot password, set password, sign up). No token; only these endpoints pass. */
export const dynamic = 'force-dynamic';

const POSTS: Record<string, string> = {
  'forgot-password': 'auth/forgot-password', 'reset-check': 'auth/reset-password/check', 'reset-password': 'auth/reset-password',
  'signup-otp': 'auth/signup/otp', 'signup-resend': 'auth/signup/resend', 'signup-verify': 'auth/signup/verify',
  'signup-preload': 'auth/signup/preload', 'signup-institute': 'auth/signup/institute',
};
/** The last step of sign up answers with a token: it becomes the sign-in cookie and never reaches the browser's code. */
const SIGNS_IN = ['signup-preload', 'signup-institute'];

export async function POST(req: Request, { params }: { params: Promise<{ action: string }> }) {
  const { action } = await params;
  const path = POSTS[action];
  if (!path) return NextResponse.json({ message: 'Not found' }, { status: 404 });
  // only the pages' own script sends JSON; a form on another site cannot, so nobody can be signed in from outside
  if (!req.headers.get('content-type')?.startsWith('application/json')) return NextResponse.json({ message: 'Unsupported request' }, { status: 415 });
  if (!backendLive) return NextResponse.json({ message: 'This needs the live server. The app is running in demo mode.' }, { status: 503 });
  let r;
  try { r = await backendFetch(path, { method: 'POST', body: await req.json().catch(() => ({})), headers: visitorHeaders(req) }); }
  catch { return NextResponse.json({ message: 'Cannot reach the server. Check that the backend is running and try again.' }, { status: 502 }); }

  if (SIGNS_IN.includes(action) && r.ok && r.json?.data?.token) {
    const { token, expires_at, ...data } = r.json.data;
    const res = NextResponse.json({ message: r.json.message, data }, { status: r.status });
    signInCookies(res, token, expires_at);
    return res;
  }
  if (r.status === 429 && r.json?.code !== 'validation') return NextResponse.json({ message: 'Too many requests. Please wait a minute and try again.' }, { status: 429 });
  // a server error page or an internal message is not for a visitor who has not signed in; the API's own messages are
  const good = r.json && !r.json.exception && (r.status < 500 || r.json.code === 'validation');
  return NextResponse.json(good ? r.json : { message: 'Something went wrong on the server. Try again later.' }, { status: good || r.status >= 400 ? r.status : 502 });
}
