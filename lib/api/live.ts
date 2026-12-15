import { useUIStore } from '@/stores/ui-store';
import { toSyear } from '@/lib/years';

/** Calls the Laravel backend through the Next proxy (/api/backend/*), scoped to the chosen institute and academic year. */
export class LiveError extends Error { constructor(public status: number, message: string) { super(message); this.name = 'LiveError'; } }

export interface LiveList<T> { data: T[]; meta: { page: number; per_page: number; total: number; last_page: number } }

/** Group view sends "all"; Laravel accepts it only for users who really administer several institutes. */
export function liveScope() {
  const s = useUIStore.getState();
  return { institute_id: s.groupView ? 'all' : s.institutionId, syear: String(toSyear(s.academicYear)) };
}

export async function liveGet<T>(path: string, params: Record<string, string | number | undefined> = {}): Promise<T> {
  const sp = new URLSearchParams(liveScope());
  Object.entries(params).forEach(([k, v]) => { if (v !== undefined && v !== '') sp.set(k, String(v)); });
  let res: Response;
  try { res = await fetch(`/api/backend/${path}?${sp}`, { cache: 'no-store' }); } catch { throw new LiveError(0, 'Cannot reach the server. Check your connection and try again.'); }
  if (res.status === 401 && typeof window !== 'undefined') window.location.assign('/login');
  const json = await res.json().catch(() => null);
  if (!res.ok) throw new LiveError(res.status, json?.error?.message ?? 'Something went wrong');
  return json as T;
}
