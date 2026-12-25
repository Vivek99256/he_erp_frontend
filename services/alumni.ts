import { liveDelete, liveGet, livePost, livePut } from '@/lib/api/live';

type Msg = { message: string; data?: { id?: number; created?: number; skipped?: number } };

export type AlumniStatus = 'Employed' | 'Higher studies' | 'Self-employed' | 'Not working' | 'Unknown';

export interface AlumniLookups {
  standards: { id: number; name: string }[];
  years: number[];
  programs: string[];
  statuses: AlumniStatus[];
}
export interface Alumnus {
  id: number; student_id: number | null; name: string; enrollment_no: string | null; email: string | null; phone: string | null;
  program: string; passing_year: number; status: AlumniStatus; organization: string | null; designation: string | null; location: string | null;
  contact_ok: boolean; notes: string | null; updated_at: string | null;
}
export interface AlumniList {
  counts: { total: number; by_status: Record<AlumniStatus, number>; contactable: number };
  truncated: boolean;
  alumni: Alumnus[];
}
export interface ImportCandidates {
  standard: string;
  default_year: number;
  students: { id: number; name: string; enrollment_no: string | null; email: string | null; phone: string | null; division: string | null; pass_year: string | null; alumni_id: number | null }[];
}
export type AlumnusBody = {
  name: string; program: string; passing_year: number; enrollment_no?: string; email?: string; phone?: string; status: AlumniStatus;
  organization?: string; designation?: string; location?: string; contact_ok: boolean; notes?: string;
};

export const fetchAlumniLookups = () => liveGet<{ data: AlumniLookups }>('alumni/lookups').then((r) => r.data);
export const fetchAlumni = (p: { passing_year?: number; program?: string; status?: string; search?: string }) =>
  liveGet<{ data: AlumniList }>('alumni', p).then((r) => r.data);
export const addAlumnus = (b: AlumnusBody) => livePost<Msg>('alumni', b);
export const updateAlumnus = (id: number, b: AlumnusBody) => livePut<Msg>(`alumni/${id}`, b);
export const deleteAlumnus = (id: number) => liveDelete<Msg>(`alumni/${id}`);
export const fetchImportCandidates = (standard_id: number) => liveGet<{ data: ImportCandidates }>('alumni/import-candidates', { standard_id }).then((r) => r.data);
export const importAlumni = (b: { standard_id: number; passing_year: number; student_ids: number[] }) => livePost<Msg>('alumni/import', b);
