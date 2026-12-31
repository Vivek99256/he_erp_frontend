import { NextResponse } from 'next/server';
import { BACKEND_URL, SESSION_COOKIE, TOKEN_COOKIE } from '@/lib/backend';

/**
 * Pass-through to Laravel for the document library. Unlike the JSON proxy it forwards the body as received
 * (file uploads are multipart) and returns the answer as received (downloads and previews are binary).
 * Laravel authorises and scopes every request itself; only the paths and methods below are reachable.
 */
const ALLOWED: Array<[RegExp, string[]]> = [
  [/^documents$/, ['GET', 'POST']],
  [/^documents\/(curriculum|textbooks|extraction-worker\/status)$/, ['GET']],
  [/^documents\/\d+$/, ['GET', 'PUT', 'DELETE']],
  [/^documents\/\d+\/[a-z-]+(\/[a-z0-9_.-]+){0,3}$/i, ['GET', 'POST', 'PUT', 'DELETE']],
  [/^documents\/\d+\/academic-chapters\/\d+\/extraction\/(topics|evidence)\/\d+$/, ['GET']],
  [/^(search\/parse|browse\/tree|tags|audit)$/, ['GET', 'POST']],
  [/^trash\/documents(\/\d+(\/restore)?)?$/, ['GET', 'POST', 'DELETE']],
  [/^curriculum\/chapter-mapping$/, ['GET', 'POST']],
  [/^academic-masters\/syllabus-imports\/(upload|html)$/, ['POST']],
  [/^academic-masters\/syllabus-imports\/\d+\/rows\/\d+\/curriculum$/, ['POST']],
];

export const isDocumentPath = (path: string) => ALLOWED.some(([pattern]) => pattern.test(path));

export async function forwardDocument(req: Request, path: string, token: string): Promise<Response> {
  if (!ALLOWED.some(([pattern, methods]) => pattern.test(path) && methods.includes(req.method))) {
    return NextResponse.json({ status: 0, message: 'Unknown endpoint.' }, { status: 404 });
  }
  const headers: Record<string, string> = { Accept: 'application/json', Authorization: `Bearer ${token}` };
  const type = req.headers.get('content-type');
  if (type) headers['Content-Type'] = type;
  const body = req.method === 'GET' ? undefined : await req.arrayBuffer();

  let upstream: Response;
  try {
    upstream = await fetch(`${BACKEND_URL}/api/v1/${path}${new URL(req.url).search}`, { method: req.method, headers, body, cache: 'no-store', redirect: 'manual' });
  } catch {
    return NextResponse.json({ status: 0, message: 'Cannot reach the server.' }, { status: 502 });
  }

  const out = new Headers();
  for (const name of ['content-type', 'content-disposition', 'retry-after', 'location']) {
    const value = upstream.headers.get(name);
    if (value) out.set(name, value);
  }
  out.set('x-content-type-options', 'nosniff');
  const res = new NextResponse(upstream.body, { status: upstream.status, headers: out });
  if (upstream.status === 401) for (const name of [SESSION_COOKIE, TOKEN_COOKIE]) res.cookies.set(name, '', { httpOnly: true, path: '/', maxAge: 0 });
  return res;
}
