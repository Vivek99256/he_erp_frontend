import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';
import { backendFetch, backendLive, SESSION_COOKIE, TOKEN_COOKIE } from '@/lib/backend';

/**
 * Proxy to Laravel /api/v1 for the browser. Only allow-listed endpoints pass; the bearer token is added here
 * from the httpOnly cookie. Laravel still authorises and scopes every request itself.
 */
export const dynamic = 'force-dynamic';
const ALLOWED = [
  /^dashboard\/summary$/,
  /^lookups\/academics$/,
  /^students$/,
  /^students\/\d+$/,
  /^students\/(quotas|houses)(\/\d+)?$/,
  /^students\/(bulk-update|transfer|bulk-batch|optional-subjects)$/,
  /^students\/reports\/(register|strength|inactive|certificates|health|requests|homework|discipline)$/,
  /^attendance\/(roster|save|register|yearly|semwise|month-to-month|overall|hrms-report|early-going)$/,
  /^admission(\/.*)?$/,
  /^internships(\/.*)?$/,
];

async function forward(req: Request, ctx: { params: Promise<{ path: string[] }> }, method: 'GET' | 'POST' | 'PUT' | 'DELETE') {
  if (!backendLive) return NextResponse.json({ error: { code: 'demo', message: 'No backend is configured.' } }, { status: 404 });
  const path = (await ctx.params).path.join('/');
  if (!ALLOWED.some((re) => re.test(path))) return NextResponse.json({ error: { code: 'not_found', message: 'Unknown endpoint.' } }, { status: 404 });
  const token = (await cookies()).get(TOKEN_COOKIE)?.value;
  if (!token) return NextResponse.json({ error: { code: 'unauthenticated', message: 'Sign in required.' } }, { status: 401 });

  let body: unknown;
  if (method === 'POST' || method === 'PUT') {
    body = await req.json().catch(() => undefined);
  }

  let r;
  try {
    r = await backendFetch(path, { method, token, body, search: new URL(req.url).search });
  } catch {
    return NextResponse.json({ error: { code: 'unreachable', message: 'Cannot reach the server.' } }, { status: 502 });
  }
  const res = NextResponse.json(r.json ?? { error: { code: 'bad_response', message: 'Unexpected server response.' } }, { status: r.json ? r.status : 502 });
  if (r.status === 401) for (const name of [SESSION_COOKIE, TOKEN_COOKIE]) res.cookies.set(name, '', { httpOnly: true, path: '/', maxAge: 0 });
  return res;
}

export async function GET(req: Request, ctx: { params: Promise<{ path: string[] }> }) {
  return forward(req, ctx, 'GET');
}

export async function POST(req: Request, ctx: { params: Promise<{ path: string[] }> }) {
  return forward(req, ctx, 'POST');
}

export async function PUT(req: Request, ctx: { params: Promise<{ path: string[] }> }) {
  return forward(req, ctx, 'PUT');
}

export async function DELETE(req: Request, ctx: { params: Promise<{ path: string[] }> }) {
  return forward(req, ctx, 'DELETE');
}
