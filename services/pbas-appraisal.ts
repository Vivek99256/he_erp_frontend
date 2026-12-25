import { liveDelete, liveGet, livePost } from '@/lib/api/live';

type Msg = { message: string };
export interface Option { id: number; name: string }

// general information (faculty profile)
export interface PbasProfile {
  facultyname: string; fathername: string; department_id: number | null; dateofjoining: string; designation: string; payband: string;
  promotiondate: string; address: string; email: string; mobile: string; extraqualification: string; lwp: string;
}
export interface PbasProfileData { saved: boolean; locked: boolean; profile: Partial<PbasProfile>; departments: Option[] }
export const fetchPbasProfile = () => liveGet<{ data: PbasProfileData }>('pbas/profile').then((r) => r.data);
export const savePbasProfile = (body: Record<string, string | number>) => livePost<Msg>('pbas/profile', body);

// the record screens (one definition per slug, sent by the server)
export interface PbasField { name: string; column: string; label: string; type: 'year' | 'select' | 'radio' | 'text' | 'number'; placeholder: string; options: { value: string; label: string }[] }
export type PbasRow = { id: number } & Record<string, string | number | null>;
export interface PbasEntryData {
  slug: string; title: string; note: string; fields: PbasField[]; columns: { key: string; label: string }[]; rows: PbasRow[];
  years: string[]; current_year: string; locked: boolean;
}
export const fetchPbasEntries = (slug: string) => liveGet<{ data: PbasEntryData }>(`pbas/entries/${slug}`).then((r) => r.data);
export const savePbasEntry = (slug: string, body: Record<string, string>) => livePost<Msg>(`pbas/entries/${slug}`, body);
export const deletePbasEntry = (slug: string, id: number) => liveDelete<Msg>(`pbas/entries/${slug}/${id}`);

// API form
export type PbasReportRow = Record<string, string | number | null>;
export interface PbasSection { rows: PbasReportRow[]; total: number | null; total_b?: number | null }
export interface PbasReport {
  profile: (PbasProfile & { department: string | null }) | null;
  sections: Record<string, PbasSection>;
  c1: number; c2: number; c3: number; c4: number; total: number; institute_name: string; syear: number;
}
export const fetchPbasReport = (userId?: number) => liveGet<{ data: PbasReport }>(userId ? `pbas/report/${userId}` : 'pbas/report').then((r) => r.data);

// HOD and Principal
export interface PbasComment { id: number; user_id: number; year: string; comment: string; created_at: string; author: string | null }
export interface PbasFacultyRow { id: number; code: string | null; name: string; locked: boolean | null; comments: PbasComment[] }
export interface HodData {
  can_choose_department: boolean; departments?: Option[]; department_id: number | null; department_name: string | null;
  years: string[]; current_year: string; faculty: PbasFacultyRow[];
}
export const fetchHod = (departmentId?: string) => liveGet<{ data: HodData }>('pbas/hod', { department_id: departmentId }).then((r) => r.data);
export const setPbasLock = (faculty_id: number, locked: boolean) => livePost<Msg>('pbas/hod/lock', { faculty_id, locked });
export const addPbasComment = (body: { faculty_id: number; year: string; comment: string }) => livePost<Msg>('pbas/hod/comments', body);

export const ACR_FIELDS = [
  ['punctuality', 'Punctuality'], ['innovative', 'Innovative approach'], ['dedication', 'Committed to work'], ['inp', 'Obedient'], ['performance', 'Overall performance'],
] as const;
export type AcrKey = (typeof ACR_FIELDS)[number][0];
export type Acr = Record<AcrKey, string | number | null>;
export interface PrincipalData { departments: Option[]; department_id: number | null; year: string | number; faculty: (PbasFacultyRow & { acr: Acr | null })[] }
export const fetchPrincipal = (departmentId?: string) => liveGet<{ data: PrincipalData }>('pbas/principal', { department_id: departmentId }).then((r) => r.data);
export const saveAcr = (body: Record<string, number>) => livePost<Msg>('pbas/principal/acr', body);
