import { liveGet } from '@/lib/api/live';

export type ReportColumnType = 'text' | 'date' | 'datetime' | 'int' | 'money' | 'badge';
export interface ReportColumn { key: string; label: string; type?: ReportColumnType }
export interface ReportFilter {
  name: string; type: 'date' | 'select' | 'text'; label: string; placeholder: string | null;
  options?: { value: string; label: string }[]; default?: string | null; division?: boolean;
}
export interface ReportMeta { key: string; title: string; description: string | null; filters: ReportFilter[]; columns: ReportColumn[] }
export type ReportRow = Record<string, string | number | null>;
export interface ReportResult { data: ReportRow[]; meta: { count: number; truncated: boolean; max: number } }

export const fetchReportMeta = (key: string) => liveGet<{ data: ReportMeta }>(`reports/${key}/meta`).then((r) => r.data);
export const fetchReport = (key: string, filters: Record<string, string>) => liveGet<ReportResult>(`reports/${key}`, filters);
