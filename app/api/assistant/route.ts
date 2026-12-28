import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';
import { BACKEND_URL, backendLive, TOKEN_COOKIE } from '@/lib/backend';

/**
 * ERP Assistant chat. It has its own route because the general proxy waits for the whole reply,
 * while this one passes the words on as the model writes them.
 */
export const dynamic = 'force-dynamic';

const fail = (status: number, message: string) => NextResponse.json({ error: { message } }, { status });

export async function POST(req: Request) {
  if (!backendLive) return fail(404, 'No backend is configured, so the assistant cannot answer.');
  const token = (await cookies()).get(TOKEN_COOKIE)?.value;
  if (!token) return fail(401, 'Sign in required.');
  const body = await req.text();
  try {
    const res = await fetch(`${BACKEND_URL}/api/v1/assistant/chat${new URL(req.url).search}`, {
      method: 'POST', body, cache: 'no-store', signal: req.signal,
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json', Accept: 'application/json' },
    });
    return new Response(res.body, { status: res.status, headers: { 'Content-Type': res.headers.get('content-type') ?? 'text/plain; charset=utf-8', 'Cache-Control': 'no-cache, no-transform' } });
  } catch {
    return fail(502, 'Cannot reach the server.');
  }
}
