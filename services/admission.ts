import { liveGet, livePost, type LiveList } from '@/lib/api/live';

export interface AdmissionApplicationRow {
  id: number;
  enquiry_no: string | null;
  first_name: string | null;
  last_name: string | null;
  mobile: string | null;
  email: string | null;
  standard_id: number | null;
  standard_name?: string | null;
  application_status: string;
  eligibility_status: string;
  selection_status: string;
  confirmation_status: string;
  student_id: number | null;
  merit_score?: number | string | null;
  merit_rank?: number | null;
  created_at?: string;
}

export interface AdmissionDashboardData {
  metrics?: Record<string, number>;
  counts?: Record<string, number>;
  funnel?: { stage: string; count: number }[];
  recent?: AdmissionApplicationRow[];
  [key: string]: unknown;
}

export async function fetchAdmissionDashboard(): Promise<AdmissionDashboardData> {
  const res = await liveGet<{ data: AdmissionDashboardData }>('admission/dashboard');
  return res.data;
}

export async function fetchAdmissionApplications(params: {
  page?: number;
  per_page?: number;
  q?: string;
  application_status?: string;
  eligibility_status?: string;
  selection_status?: string;
  confirmation_status?: string;
}): Promise<LiveList<AdmissionApplicationRow>> {
  return liveGet<LiveList<AdmissionApplicationRow>>('admission/applications', params);
}

export async function fetchAdmissionDetail(enquiryId: number): Promise<Record<string, any>> {
  const res = await liveGet<{ data: Record<string, any> }>(`admission/applications/${enquiryId}`);
  return res.data;
}

export async function runAdmissionAction(
  enquiryId: number,
  action: string,
  payload: Record<string, unknown> = {},
): Promise<{ message: string }> {
  return livePost(`admission/applications/${enquiryId}/action`, { action, ...payload });
}

export async function fetchAdmissionDocuments(status = 'all'): Promise<{
  data: any[];
  statuses: Record<string, string>;
}> {
  return liveGet('admission/documents', { status });
}

export async function verifyAdmissionDocument(id: number): Promise<{ message: string }> {
  return livePost(`admission/documents/${id}/verify`, {});
}

export async function rejectAdmissionDocument(
  id: number,
  reason: string,
  mode: 'reject' | 'resubmit' = 'reject',
): Promise<{ message: string }> {
  return livePost(`admission/documents/${id}/reject`, { reason, mode });
}

export async function fetchAdmissionOffers(status = ''): Promise<{
  data: any[];
  statuses: Record<string, string>;
}> {
  return liveGet('admission/offers', { status });
}

export async function fetchAdmissionFees(q = ''): Promise<{ data: any[] }> {
  return liveGet('admission/fees', { q });
}

export async function fetchAdmissionReport(
  type: string,
  filters: { standard_id?: string; from?: string; to?: string } = {},
): Promise<{
  types: Record<string, string>;
  type: string;
  report: { title: string; headings: string[]; rows: any[][] } | null;
}> {
  const res = await liveGet<{ data: any }>('admission/reports', { type, ...filters });
  return res.data;
}

export async function fetchAdmissionSettings(): Promise<{
  settings: Record<string, any>;
  requirements: any[];
  rules: any[];
}> {
  const res = await liveGet<{ data: any }>('admission/settings');
  return res.data;
}

export async function saveAdmissionSettings(settings: Record<string, any>): Promise<{ message: string }> {
  return livePost('admission/settings', { settings });
}
