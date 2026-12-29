import { NextResponse } from 'next/server';
import { backendFetch, backendLive, visitorHeaders } from '@/lib/backend';

/** The candidate's assessment, opened with the link in the e-mail. No sign-in. */
export const dynamic = 'force-dynamic';

type Context = { params: Promise<{ token: string }> };
const gone = () => NextResponse.json({ message: 'This link does not work.' }, { status: 404 });

async function pass(req: Request, path: string, init: { method?: string; body?: unknown } = {}) {
  if (!backendLive) return NextResponse.json({ message: 'This needs the live server.' }, { status: 503 });
  try {
    const r = await backendFetch(path, { ...init, headers: visitorHeaders(req) });
    if (r.status === 429) return NextResponse.json({ message: 'Too many requests. Please wait a minute and try again.' }, { status: 429 });
    const good = r.json && !r.json.exception && (r.status < 500 || r.json.code === 'validation');
    return NextResponse.json(good ? r.json : { message: 'Something went wrong on the server. Try again later.' }, { status: good || r.status >= 400 ? r.status : 502 });
  } catch { return NextResponse.json({ message: 'Cannot reach the server. Try again later.' }, { status: 502 }); }
}

export async function GET(req: Request, { params }: Context) {
  const { token } = await params;
  return /^[A-Za-z0-9]{48}$/.test(token) ? pass(req, `candidate-test/${token}`) : gone();
}

/** {action: 'start'} or {action: 'answers', answers, away, finish} */
export async function POST(req: Request, { params }: Context) {
  const { token } = await params;
  if (!/^[A-Za-z0-9]{48}$/.test(token)) return gone();
  if (!req.headers.get('content-type')?.startsWith('application/json')) return NextResponse.json({ message: 'Unsupported request' }, { status: 415 });
  const { action, ...body } = await req.json().catch(() => ({} as { action?: string }));
  if (action !== 'start' && action !== 'answers') return gone();
  return pass(req, `candidate-test/${token}/${action}`, { method: 'POST', body });
}
