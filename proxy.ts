import { NextResponse, type NextRequest } from 'next/server';

/** Route protection (Next 16 `proxy`, formerly middleware). Demo cookie only; real check = verify the Laravel token. */
export function proxy(req: NextRequest) {
  const { pathname } = req.nextUrl;
  const signedIn = req.cookies.has('erp-session');
  if (!signedIn && !pathname.startsWith('/login')) {
    const url = req.nextUrl.clone(); url.pathname = '/login'; url.search = `?next=${encodeURIComponent(pathname)}`;
    return NextResponse.redirect(url);
  }
  if (signedIn && pathname.startsWith('/login')) { const url = req.nextUrl.clone(); url.pathname = '/overview/dashboard/executive'; url.search = ''; return NextResponse.redirect(url); }
  return NextResponse.next();
}
export const config = { matcher: ['/((?!api|_next|.*\\..*).*)']  /* skips /api, /_next and any file with an extension (images, icons) */ };
