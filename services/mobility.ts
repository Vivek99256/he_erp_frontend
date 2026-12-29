import { liveDelete, liveGet, livePost, livePut } from '@/lib/api/live';

/** Talent Management > Mobility & Succession, and Offboarding. */
type Saved = { message: string };
type Named = { id: number; name: string };
export type Row = Record<string, string | number | boolean | null> & { id: number };
export type MobilityKind = 'jobs' | 'moves' | 'plans' | 'candidates' | 'pools' | 'members';
export type Mobility = Record<MobilityKind, Row[]> & { options: { staff: Named[]; departments: Named[] } };
export interface ExitCase extends Row { employee: string; status: string; clearances_total: number; clearances_done: number }
export interface Offboarding { cases: ExitCase[]; staff: Named[] }
export interface ExitDetail {
  clearances: { id: number; department_key: string; label: string; status: string; remarks: string | null }[];
  documents: { id: number; title: string; status: string; is_mandatory: boolean; file_name: string | null; has_file: boolean }[];
}

export const fetchMobility = () => liveGet<{ data: Mobility }>('mobility').then((r) => r.data);
export const saveMobility = (kind: MobilityKind, id: number | null, body: Record<string, unknown>) => (id ? livePut<Saved>(`mobility/${kind}/${id}`, body) : livePost<Saved>(`mobility/${kind}`, body));
export const deleteMobility = (kind: MobilityKind, id: number) => liveDelete<Saved>(`mobility/${kind}/${id}`);
export const decideMove = (id: number, action: 'approve' | 'reject' | 'complete') => livePost<Saved>(`mobility/moves/${id}/decision`, { action });
export const fetchOffboarding = () => liveGet<{ data: Offboarding }>('offboarding').then((r) => r.data);
export const fetchExit = (id: number) => liveGet<{ data: ExitDetail }>(`offboarding/${id}`).then((r) => r.data);
export const saveExit = (id: number | null, body: Record<string, unknown>) => (id ? livePut<Saved>(`offboarding/${id}`, body) : livePost<Saved>('offboarding', body));
export const saveClearance = (id: number, status: string) => livePut<Saved>(`offboarding/clearances/${id}`, { status });
export const saveExitDocument = (id: number, body: Record<string, unknown>) => livePut<Saved>(`offboarding/documents/${id}`, body);
export const fetchExitDocument = (id: number) => liveGet<{ data: { name: string; data: string } }>(`offboarding/documents/${id}/file`).then((r) => r.data);
