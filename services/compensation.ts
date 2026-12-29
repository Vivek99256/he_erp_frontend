import { liveDelete, liveGet, livePost, livePut } from '@/lib/api/live';

/** Talent Management > Compensation. */
type Saved = { message: string };
export type CompKind = 'revisions' | 'bonuses';
export type CompRow = Record<string, string | number | null> & { id: number; employee: string; status: string };
export interface Compensation { revisions: CompRow[]; bonuses: CompRow[]; cycles: { id: number; name: string }[]; staff: { id: number; name: string }[] }

export const fetchCompensation = () => liveGet<{ data: Compensation }>('compensation').then((r) => r.data);
export const saveComp = (kind: CompKind, id: number | null, body: Record<string, unknown>) => (id ? livePut<Saved>(`compensation/${kind}/${id}`, body) : livePost<Saved>(`compensation/${kind}`, body));
export const deleteComp = (kind: CompKind, id: number) => liveDelete<Saved>(`compensation/${kind}/${id}`);
export const decideComp = (kind: CompKind, ids: number[], action: 'submit' | 'approve' | 'reject' | 'mark_paid') => livePost<Saved>(`compensation/${kind}/decision`, { ids, action });
