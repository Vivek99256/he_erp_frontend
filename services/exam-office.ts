import { liveDelete, liveGet, livePost } from '@/lib/api/live';

type Msg = { message: string };
type Params = Record<string, string | number | undefined>;

// ── Answer sheet / result files ──
export interface SheetStudent {
  id: number; enrollment_no: string | null; roll_no: string | null; division: string | null; name: string;
  file: { id: number; name: string; type: string; uploaded_at: string | null } | null;
}
export const fetchAnswerSheets = (p: Params) => liveGet<{ data: SheetStudent[] }>('exam/answer-sheets', p).then((r) => r.data);
export const uploadAnswerSheet = (body: { standard_id: number; term_id: number; student_id: number; file_name: string; content: string }) => livePost<Msg>('exam/answer-sheets', body);
export const fetchAnswerSheetFile = (id: number) => liveGet<{ data: { name: string; mime: string; content: string } }>(`exam/answer-sheets/${id}/file`).then((r) => r.data);
export const deleteAnswerSheet = (id: number) => liveDelete<Msg>(`exam/answer-sheets/${id}`);

// ── Barcodes ──
export interface BarcodeItem { id: number; code: string; title: string; subtitle: string | null }
export const fetchBarcodes = (p: Params) => liveGet<{ data: BarcodeItem[] }>('exam/barcodes', p).then((r) => r.data);

// ── Certificates and hall tickets ──
export interface CertLookups {
  templates: { id: number; title: string; ready: boolean; hall_ticket: boolean }[];
  exams: { id: number; title: string; standard_id: number; term_id: number }[];
  standards: { id: number; name: string }[];
  divisions: { standard_id: number; id: number; name: string }[];
}
export interface CertStudent { id: number; enrollment_no: string | null; roll_no: string | null; division: string | null; name: string; form_status: 'Submitted' | 'Approved' | 'Rejected' | null }
export interface CertDoc { student_id: number; name: string; certificate_no: string; html: string; id?: number }
export const fetchCertLookups = () => liveGet<{ data: CertLookups }>('certificates/lookups').then((r) => r.data);
export const fetchCertStudents = (p: Params) => liveGet<{ data: CertStudent[] }>('certificates/students', p).then((r) => r.data);
export const previewCertificates = (body: { template_id: number; student_ids: number[]; reason?: string; exam_id?: number }) => livePost<{ data: CertDoc[] }>('certificates/preview', body).then((r) => r.data);
export const issueCertificates = (body: { template_id: number; student_ids: number[]; reason?: string; exam_id?: number }) => livePost<Msg & { data: CertDoc[] }>('certificates/issue', body);
