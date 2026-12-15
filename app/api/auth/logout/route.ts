import { NextResponse } from 'next/server';
import { SESSION_COOKIE, TOKEN_COOKIE } from '@/lib/backend';

export async function POST() {
  const res = NextResponse.json({ success: true, message: 'Signed out', data: null });
  for (const name of [SESSION_COOKIE, TOKEN_COOKIE]) res.cookies.set(name, '', { httpOnly: true, path: '/', maxAge: 0 });
  return res;
}
