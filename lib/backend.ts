import 'server-only';
import type { NextResponse } from 'next/server';

/**
 * Server-side access to the Laravel backend. The JWT lives in an httpOnly cookie and is only ever sent from
 * Next route handlers, never exposed to browser code.
 */
const productionBackend = 'https://he2.triz.co.in';
export const BACKEND_URL = (process.env.BACKEND_URL?.trim() || (process.env.VERCEL_ENV === 'production' ? productionBackend : '')).replace(/\/+$/, '');
export const backendLive = BACKEND_URL !== '';
export const TOKEN_COOKIE = 'erp-token';
export const SESSION_COOKIE = 'erp-session';

/** Signs the browser in with a Laravel token (login and sign up). The token stays in an httpOnly cookie. */
export function signInCookies(res: NextResponse, token: string, expiresAt: string) {
  const maxAge = Math.max(60, Math.floor((new Date(expiresAt).getTime() - Date.now()) / 1000) || 60 * 60 * 12);
  const secure = process.env.NODE_ENV === 'production';
  res.cookies.set(TOKEN_COOKIE, token, { httpOnly: true, sameSite: 'lax', secure, path: '/', maxAge });
  res.cookies.set(SESSION_COOKIE, 'live', { httpOnly: true, sameSite: 'lax', secure, path: '/', maxAge });
}

/**
 * Who is really asking. Without this Laravel sees this server for every visitor. The address is read only from a header
 * the host writes itself (x-real-ip on Vercel, elsewhere the one named in WEB_IP_HEADER), never one the browser could
 * choose, and Laravel trusts it only with the shared WEB_PROXY_SECRET (set the same value here and on Laravel).
 */
export function visitorHeaders(req: Request): Record<string, string> {
  const source = process.env.WEB_IP_HEADER || (process.env.VERCEL ? 'x-real-ip' : '');
  const ip = source ? (req.headers.get(source)?.split(',').pop() ?? '').trim() : '';
  const secret = process.env.WEB_PROXY_SECRET;
  if (!ip) return {};
  return secret ? { 'X-Visitor-Ip': ip, 'X-Web-Secret': secret } : { 'X-Visitor-Ip': ip };
}

export async function backendFetch(path: string, init: { method?: string; token?: string; body?: unknown; search?: string; headers?: Record<string, string> } = {}) {
  const headers: Record<string, string> = { ...init.headers, Accept: 'application/json' };
  if (init.token) headers.Authorization = `Bearer ${init.token}`;
  if (init.body !== undefined) headers['Content-Type'] = 'application/json';
  const res = await fetch(`${BACKEND_URL}/api/v1/${path}${init.search ?? ''}`, { method: init.method ?? 'GET', headers, body: init.body !== undefined ? JSON.stringify(init.body) : undefined, cache: 'no-store' });
  // Laravel may print stray whitespace before the JSON body: parse the trimmed text.
  const text = (await res.text()).trim();
  let json: any = null; try { json = text ? JSON.parse(text) : null; } catch { /* non-JSON error page */ }
  return { status: res.status, ok: res.ok, json };
}
