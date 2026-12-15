/**
 * Typed API client for the Laravel backend (new versioned API, see migration map Appendix A).
 * Not used by the sample screens yet: they read mock data. When a module goes live, its service in `services/`
 * calls `api.get/post` instead of returning mock rows. No module ships on mock data.
 *
 * Envelope: { success, message, data, meta?, errors? } with real HTTP status codes.
 * Auth: the token lives in an httpOnly cookie set by a Next route handler, never in localStorage.
 */
export interface ApiMeta { page: number; per_page: number; total: number }
export interface ApiEnvelope<T> { success: boolean; message: string; data: T; meta?: ApiMeta; errors?: Record<string, string[]> }

export class ApiError extends Error {
  constructor(public status: number, message: string, public fieldErrors?: Record<string, string[]>) { super(message); this.name = 'ApiError'; }
  get isUnauthorized() { return this.status === 401; }
  get isForbidden() { return this.status === 403; }
  get isValidation() { return this.status === 422; }
}

const BASE = process.env.NEXT_PUBLIC_API_BASE_URL ?? '';
export const USE_MOCK = (process.env.NEXT_PUBLIC_USE_MOCK ?? 'true') === 'true';

async function request<T>(method: string, path: string, body?: unknown, signal?: AbortSignal): Promise<ApiEnvelope<T>> {
  let res: Response;
  try {
    res = await fetch(`${BASE}/api/v1${path}`, { method, credentials: 'include', signal, headers: { Accept: 'application/json', ...(body ? { 'Content-Type': 'application/json' } : {}) }, body: body ? JSON.stringify(body) : undefined });
  } catch {
    throw new ApiError(0, 'Network error. Check your connection and try again.');
  }
  const json = (await res.json().catch(() => null)) as ApiEnvelope<T> | null;
  if (res.status === 401 && typeof window !== 'undefined') window.location.assign('/login');
  if (!res.ok || !json?.success) throw new ApiError(res.status, json?.message ?? 'Something went wrong', json?.errors);
  return json;
}

export const api = {
  get: <T>(path: string, signal?: AbortSignal) => request<T>('GET', path, undefined, signal),
  post: <T>(path: string, body?: unknown) => request<T>('POST', path, body),
  put: <T>(path: string, body?: unknown) => request<T>('PUT', path, body),
  del: <T>(path: string) => request<T>('DELETE', path),
};

/** Server-side list contract (task F9): page, per_page, sort, filters[...], search. */
export function listQuery(q: { page: number; perPage: number; sort?: string; search?: string; filters?: Record<string, string> }) {
  const p = new URLSearchParams({ page: String(q.page), per_page: String(q.perPage) });
  if (q.sort) p.set('sort', q.sort);
  if (q.search) p.set('search', q.search);
  Object.entries(q.filters ?? {}).forEach(([k, v]) => v && p.set(`filters[${k}]`, v));
  return `?${p.toString()}`;
}
