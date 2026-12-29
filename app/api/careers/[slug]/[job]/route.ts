import { NextResponse } from 'next/server';
import { backendFetch, backendLive, visitorHeaders } from '@/lib/backend';

/** An application from the public careers page, with the résumé inside the JSON body. */
export const dynamic = 'force-dynamic';

export async function POST(req: Request, { params }: { params: Promise<{ slug: string; job: string }> }) {
  const { slug, job } = await params;
  if (!/^[a-z0-9-]{1,100}$/.test(slug) || !/^\d{1,18}$/.test(job)) return NextResponse.json({ message: 'This page is not available.' }, { status: 404 });
  // only the page's own script sends JSON; a form on another site cannot
  if (!req.headers.get('content-type')?.startsWith('application/json')) return NextResponse.json({ message: 'Unsupported request' }, { status: 415 });
  // a 5 MB file is about 7 MB as base64; anything much larger is refused before it is read
  if (Number(req.headers.get('content-length') ?? 0) > 7_500_000) return NextResponse.json({ message: 'The résumé may be at most 5 MB.' }, { status: 413 });
  if (!backendLive) return NextResponse.json({ message: 'This needs the live server.' }, { status: 503 });
  try {
    const r = await backendFetch(`careers/${slug}/postings/${job}/apply`, { method: 'POST', body: await req.json().catch(() => ({})), headers: visitorHeaders(req) });
    if (r.status === 429) return NextResponse.json({ message: 'Too many applications from here. Please try again in a few minutes.' }, { status: 429 });
    const good = r.json && !r.json.exception && (r.status < 500 || r.json.code === 'validation');
    return NextResponse.json(good ? { message: r.json.message } : { message: 'Something went wrong on the server. Try again later.' }, { status: good || r.status >= 400 ? r.status : 502 });
  } catch { return NextResponse.json({ message: 'Cannot reach the server. Try again later.' }, { status: 502 }); }
}
