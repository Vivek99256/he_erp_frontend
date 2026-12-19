import 'server-only';

/**
 * Server-side access to the Laravel backend. The JWT lives in an httpOnly cookie and is only ever sent from
 * Next route handlers, never exposed to browser code.
 */
const productionBackend = 'https://he2.triz.co.in';
export const BACKEND_URL = (process.env.BACKEND_URL?.trim() || (process.env.VERCEL_ENV === 'production' ? productionBackend : '')).replace(/\/+$/, '');
export const backendLive = BACKEND_URL !== '';
export const TOKEN_COOKIE = 'erp-token';
export const SESSION_COOKIE = 'erp-session';

export async function backendFetch(path: string, init: { method?: string; token?: string; body?: unknown; search?: string } = {}) {
  const headers: Record<string, string> = { Accept: 'application/json' };
  if (init.token) headers.Authorization = `Bearer ${init.token}`;
  if (init.body !== undefined) headers['Content-Type'] = 'application/json';
  const prefix = BACKEND_URL === productionBackend && path === 'auth/login' ? '/api' : '/api/v1';
  const res = await fetch(`${BACKEND_URL}${prefix}/${path}${init.search ?? ''}`, { method: init.method ?? 'GET', headers, body: init.body !== undefined ? JSON.stringify(init.body) : undefined, cache: 'no-store' });
  // Laravel may print stray whitespace before the JSON body: parse the trimmed text.
  const text = (await res.text()).trim();
  let json: any = null; try { json = text ? JSON.parse(text) : null; } catch { /* non-JSON error page */ }
  return { status: res.status, ok: res.ok, json };
}
