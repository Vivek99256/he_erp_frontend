import { liveDelete, liveGet, livePost, livePut } from '@/lib/api/live';
import type { UploadBody } from '@/services/office';

type Msg = { message: string };

export interface NaacNode { id: number; parent_id: number; level: number; title: string; description: string; score: number | null; written: boolean; documents: number; files: number; own: boolean }
export interface NaacDocument { id: number; title: string; own: boolean; upload_id: number | null; availability: string; file: string | null; url: string | null }
export interface NaacMetric { id: number; title: string; level: number; path: string[]; description: string; details: string; score: number | null; documents: NaacDocument[]; own: boolean }
export interface NaacCriterion {
  id: number; number: number; title: string; metrics: number; score: number; max: number; weightage: number; weighted: number;
  sections: { id: number; title: string; metrics: { id: number; title: string; score: number }[] }[];
}
export interface NaacReportItem {
  id: number; title: string; level: number; path: string[]; score: number | null; details: string;
  documents: { upload_id: number; title: string; availability: string | null; url: string | null; file: string | null }[];
}

export const fetchNaacTree = () => liveGet<{ data: NaacNode[] }>('admin-tools/naac').then((r) => r.data);
export const fetchNaacMetric = (id: number) => liveGet<{ data: NaacMetric }>(`admin-tools/naac/${id}`).then((r) => r.data);
export const saveNaacMetric = (id: number, body: { details?: string; score?: number }) => livePut<Msg>(`admin-tools/naac/${id}`, body);
export const addNaacStandard = (parent: number, body: { title: string; description: string }) => livePost<Msg>(`admin-tools/naac/${parent}/standards`, body);
export const removeNaacStandard = (id: number) => liveDelete<Msg>(`admin-tools/naac/${id}`);
export const addNaacDocument = (menu: number, title: string) => livePost<Msg>(`admin-tools/naac/${menu}/documents`, { title });
export const removeNaacDocument = (menu: number, doc: number) => liveDelete<Msg>(`admin-tools/naac/${menu}/documents/${doc}`);
export const saveNaacDocument = (menu: number, doc: number, body: { availability: string; file?: UploadBody | null }) => livePut<Msg>(`admin-tools/naac/${menu}/documents/${doc}`, body);
export const deleteNaacUpload = (menu: number, upload: number) => liveDelete<Msg>(`admin-tools/naac/${menu}/uploads/${upload}`);
export const fetchNaacScore = () => liveGet<{ data: NaacCriterion[] }>('admin-tools/naac-score').then((r) => r.data);
export const fetchNaacReport = (menu: number) => liveGet<{ data: NaacReportItem[] }>('admin-tools/naac-report', { menu }).then((r) => r.data);

export interface IqacSection { key: string; title: string; questions: string[]; sub: string[]; head: string; sub_head: string; data: string }
export interface IqacFigure { key: string; label: string; yearly: boolean; year: string; number: string }
export interface Iqac {
  a1: Record<string, string>;
  files: Record<string, { name: string; url: string | null } | null>;
  choices: Record<string, string[]>;
  a2: IqacSection[];
  a3: IqacFigure[];
}
export const fetchIqac = () => liveGet<{ data: Iqac }>('admin-tools/iqac').then((r) => r.data);
export const saveIqacA1 = (body: Record<string, unknown>) => livePut<Msg>('admin-tools/iqac/a1', body);
export const saveIqacA2 = (sections: Record<string, { head: string; sub_head: string; data: string }>) => livePut<Msg>('admin-tools/iqac/a2', { sections });
export const saveIqacA3 = (figures: Record<string, { year: string; number: string }>) => livePut<Msg>('admin-tools/iqac/a3', { figures });
