import { NextResponse, type NextRequest } from 'next/server';

/** Pages anybody may open. All but the password link also send a signed-in user back to the dashboard. */
const BEFORE_SIGN_IN = ['/login', '/forgot-password', '/signup'];
const is = (pathname: string, pages: string[]) => pages.some((p) => pathname === p || pathname.startsWith(`${p}/`));

/** Route protection (Next 16 `proxy`, formerly middleware). Demo cookie only; real check = verify the Laravel token. */
export function proxy(req: NextRequest) {
  const { pathname } = req.nextUrl;
  const signedIn = req.cookies.has('erp-session');
  // the careers page of an institute is for the public: signed in or not, it is shown as it is
  if (!signedIn && !is(pathname, [...BEFORE_SIGN_IN, '/reset-password', '/careers'])) {
    const url = req.nextUrl.clone(); url.pathname = '/login'; url.search = `?next=${encodeURIComponent(pathname)}`;
    return NextResponse.redirect(url);
  }
  if (signedIn && is(pathname, BEFORE_SIGN_IN)) { const url = req.nextUrl.clone(); url.pathname = '/overview/dashboard/executive'; url.search = ''; return NextResponse.redirect(url); }
  return NextResponse.next();
}
export const config = { matcher: ['/((?!api|_next|.*\\..*).*)']  /* skips /api, /_next and any file with an extension (images, icons) */ };
