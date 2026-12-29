import { NextResponse } from 'next/server';
import { backendFetch, backendLive, visitorHeaders } from '@/lib/backend';

/** The public careers page: the published openings of one institute. No sign-in. */
export const dynamic = 'force-dynamic';

export async function GET(req: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  if (!/^[a-z0-9-]{1,100}$/.test(slug)) return NextResponse.json({ message: 'This page is not available.' }, { status: 404 });
  if (!backendLive) return NextResponse.json({ message: 'This needs the live server.' }, { status: 503 });
  try {
    const r = await backendFetch(`careers/${slug}`, { headers: visitorHeaders(req) });
    if (r.status === 429) return NextResponse.json({ message: 'Too many requests. Please wait a minute and try again.' }, { status: 429 });
    if (r.status === 404) return NextResponse.json({ message: 'This page is not available.' }, { status: 404 });
    if (!r.ok || !r.json) return NextResponse.json({ message: 'Something went wrong on the server. Try again later.' }, { status: 502 });
    return NextResponse.json(r.json);
  } catch { return NextResponse.json({ message: 'Cannot reach the server. Try again later.' }, { status: 502 }); }
}
