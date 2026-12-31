import { liveGet, livePost } from '@/lib/api/live';

export interface BrainSignal {
  key: string; severity: 'high' | 'medium' | 'low'; area: string; title: string; why: string; evidence: string; action: string;
  items: { label: string; value: string }[]; year: number | null;
}
export interface BrainCoverage { key: string; label: string; records: number; year: number | null; status: 'available' | 'older' | 'missing'; action: string }
export interface BrainDepartment { id: number; name: string; students?: number; attendance?: number; low_attendance?: number; marked?: number; fees_collected?: number }
export interface BrainSummary {
  syear: number; coverage: BrainCoverage[]; signals: BrainSignal[];
  departments: { years: { students?: number; attendance?: number | null; fees?: number | null }; rows: BrainDepartment[] };
}

export const fetchBrainSummary = () => liveGet<{ data: BrainSummary }>('brain/summary').then((r) => r.data);

export interface BrainTreeNode { label: string; children?: BrainTreeNode[] }
export interface BrainDecisionItem { key: string; title: string; detail: string; owner: string; status: string; actions: string[] }
export type BrainBlock =
  | { type: 'table'; title: string; columns: string[]; rows: string[][] }
  | { type: 'bars'; title: string; label: string; data: { name: string; value: number }[] }
  | { type: 'note'; title: string; text: string }
  | { type: 'tree'; title: string; nodes: BrainTreeNode[] }
  | { type: 'decisions'; title: string; ready: boolean; items: BrainDecisionItem[] };
export interface BrainPageData { cards: { title: string; value: string; description: string }[]; blocks: BrainBlock[] }

export const fetchBrainPage = (page: string) => liveGet<{ data: BrainPageData }>(`brain/pages/${page}`).then((r) => r.data);
export const saveBrainDecision = (key: string, status: string) => livePost('brain/decisions', { key, status });
