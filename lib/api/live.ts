import { useUIStore } from '@/stores/ui-store';
import { toSyear } from '@/lib/years';

/** Calls the Laravel backend through the Next proxy (/api/backend/*), scoped to the chosen institute and academic year. */
export class LiveError extends Error {
  constructor(
    public status: number,
    message: string,
    public fields?: Record<string, string[]>,
    public blocking?: string[],
  ) {
    super(message);
    this.name = 'LiveError';
  }
}

export interface LiveList<T> { data: T[]; meta: { page: number; per_page: number; total: number; last_page: number } }

/** Group view sends "all"; Laravel accepts it only for users who really administer several institutes. */
export function liveScope() {
  const s = useUIStore.getState();
  return {
    institute_id: s.groupView ? 'all' : s.institutionId,
    syear: String(toSyear(s.academicYear)),
    ...(s.termId ? { term_id: s.termId } : {}),
  };
}

async function request<T>(
  method: 'GET' | 'POST' | 'PUT' | 'DELETE',
  path: string,
  opts: { params?: Record<string, string | number | undefined>; body?: unknown } = {},
): Promise<T> {
  const sp = new URLSearchParams(liveScope());
  Object.entries(opts.params ?? {}).forEach(([k, v]) => { if (v !== undefined && v !== '') sp.set(k, String(v)); });
  let res: Response;
  try {
    res = await fetch(`/api/backend/${path}?${sp}`, {
      method,
      headers: opts.body !== undefined ? { 'Content-Type': 'application/json' } : undefined,
      body: opts.body !== undefined ? JSON.stringify(opts.body) : undefined,
      cache: 'no-store',
    });
  } catch {
    throw new LiveError(0, 'Cannot reach the server. Check your connection and try again.');
  }
  if (res.status === 401 && typeof window !== 'undefined') window.location.assign('/login');
  const json = await res.json().catch(() => null);
  if (!res.ok) throw new LiveError(res.status, json?.error?.message ?? json?.message ?? 'Something went wrong', json?.error?.fields, json?.error?.blocking);
  return json as T;
}

export function liveGet<T>(path: string, params: Record<string, string | number | undefined> = {}): Promise<T> {
  return request<T>('GET', path, { params });
}

export function livePost<T>(path: string, body: unknown, params: Record<string, string | number | undefined> = {}): Promise<T> {
  return request<T>('POST', path, { params, body });
}

export function livePut<T>(path: string, body: unknown, params: Record<string, string | number | undefined> = {}): Promise<T> {
  return request<T>('PUT', path, { params, body });
}

export function liveDelete<T>(path: string, params: Record<string, string | number | undefined> = {}): Promise<T> {
  return request<T>('DELETE', path, { params });
}
