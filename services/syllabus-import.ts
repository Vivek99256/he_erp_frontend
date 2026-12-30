import { LiveError, liveGet, livePost, livePut, liveScope } from '@/lib/api/live';

/** University Syllabus Import (Laravel academic-masters/syllabus-imports). */
const BASE = 'academic-masters/syllabus-imports';
type Msg = { message: string };

export type ImportStatus = 'queued' | 'processing' | 'ready' | 'failed';
export type RowStatus = 'valid' | 'duplicate' | 'invalid' | 'skipped' | 'imported';
export interface ImportCounts { total: number; valid: number; duplicate: number; invalid: number; skipped: number; imported: number }

export interface SyllabusImport {
  id: number; /** The Document Library record; null only for imports made before the library integration. */ document_id: number | null; source_type: 'pdf' | 'url' | 'html'; source_url: string | null; file_name: string | null;
  university: string; programme: string; branch: string | null; semester: string; syear: number; effective_year: number;
  status: ImportStatus; stage: string | null; progress: number; total_pages: number | null; processed_pages: number;
  error: string | null; retryable: boolean; stalled: boolean; created_at: string; counts: ImportCounts;
}
export interface RowIssue { code: string; severity: 'error' | 'warning'; message: string }
export interface SyllabusRow {
  id: number; subject_code: string | null; subject_name: string | null; semester_no: number | null; year_label: string | null;
  category: string | null; is_elective: boolean | null; credits: number | null;
  theory_hours: number | null; tutorial_hours: number | null; practical_hours: number | null; hours_basis: 'per_week' | 'per_semester' | null;
  marks: Record<string, number>; effective_from: string | null; effective_year: number | null;
  page_from: number | null; page_to: number | null; method: string; edited_fields: string[];
  /** The subject's own syllabus PDF when the source page links one, otherwise the page or PDF it came from. */
  source_url: string | null;
  issues: RowIssue[]; status: RowStatus; link_existing: boolean; subject_category: string | null;
  subject_id: number | null; import_action: 'created' | 'linked' | null;
  /** Where this subject's detailed syllabus stands in the Document Library. */
  curriculum: { state: CurriculumState | null; document_id: number | null; error: string | null; has_link: boolean; /** Why it was not stored automatically, or what could not be derived. */ note: string | null };
}
/** An existing Subject Master record, with how many chapters it already holds in that semester. */
export interface ExistingSubject { id: number; name: string; code: string | null; chapters: number }
export type CurriculumState = 'queued' | 'fetching' | 'extracting' | 'ready_for_review' | 'stored' | 'failed' | 'extract_failed';
export interface SyllabusImportDetail extends SyllabusImport {
  semester_map: Record<string, number>;
  detected: { university: string[]; programmes: string[]; branches: string[]; semesters: number[]; versions: string[]; warnings?: string[] } | null;
  ai_calls: number;
  rows: SyllabusRow[];
  /** By row id: the existing record a commit would reuse. */
  matches: Record<string, ExistingSubject>;
  /** Subjects of the mapped semesters that this syllabus does not contain; a commit leaves them as they are. */
  not_in_syllabus: ExistingSubject[];
}
export interface SyllabusOptions {
  sections: { id: number; title: string }[];
  semesters: { id: number; name: string; section_id: number; section: string; semester_no: number | null }[];
  categories: string[];
  url_import_available: boolean;
  max_upload_mb: number;
}
export interface UploadTarget { university: string; programme: string; branch: string; semester: string; effective_year: string; syear: string; batch_uuid: string }
export type RowPatch = Partial<Pick<SyllabusRow, 'subject_name' | 'subject_code' | 'semester_no' | 'is_elective' | 'link_existing' | 'subject_category'>>;

export const fetchSyllabusOptions = () => liveGet<{ data: SyllabusOptions }>(`${BASE}/options`).then((r) => r.data);
export const fetchSyllabusImports = () => liveGet<{ data: SyllabusImport[] }>(BASE).then((r) => r.data);
export const fetchSyllabusImport = (id: number) => liveGet<{ data: SyllabusImportDetail }>(`${BASE}/${id}`).then((r) => r.data);
export const saveSemesterMap = (id: number, semester_map: Record<string, number>) => livePut<Msg>(`${BASE}/${id}`, { semester_map });
export const saveSyllabusRow = (id: number, rowId: number, patch: RowPatch) => livePut<Msg>(`${BASE}/${id}/rows/${rowId}`, patch);
/** Imports the chosen subjects and queues each one's official syllabus for extraction. */
export const commitSyllabusRows = (id: number, row_ids: number[]) => livePost<Msg>(`${BASE}/${id}/commit`, { row_ids, extract: true });
export const retrySyllabusImport = (id: number) => livePost<Msg>(`${BASE}/${id}/retry`, {});

/** A PDF or subject-table address starts an import; a page that only links to PDFs returns the links to choose from. */
export type PdfLink = { url: string; label: string };
export type UrlImportResult = Msg & { data: { id?: number; existing?: boolean; pdf_links?: PdfLink[] } };
export const importSyllabusUrl = (url: string, target: UploadTarget) => livePost<UrlImportResult>(`${BASE}/url`, { ...target, url });

export const fetchSyllabusImportOfDocument = (documentId: number) => liveGet<{ data: SyllabusImport[] }>(BASE, { document_id: String(documentId) }).then((r) => r.data[0] ?? null);
export const collectSubjectCurricula = (id: number, row_ids: number[]) => livePost<Msg>(`${BASE}/${id}/curricula`, { row_ids });

/** One file per request (multipart), so one bad file does not lose the others. */
async function sendFile(path: string, file: File, fields: Record<string, string>) {
  const form = new FormData();
  form.append('file', file);
  Object.entries(fields).forEach(([k, v]) => { if (v !== '') form.append(k, v); });
  let res: Response;
  try {
    res = await fetch(`/api/backend/${BASE}/${path}?${new URLSearchParams(liveScope())}`, { method: 'POST', body: form, cache: 'no-store' });
  } catch {
    throw new LiveError(0, 'Cannot reach the server. Check your connection and try again.');
  }
  if (res.status === 401) window.location.assign('/login');
  const json = await res.json().catch(() => null);
  if (!res.ok) throw new LiveError(res.status, res.status === 413 ? 'This file is larger than the server accepts.' : (json?.error?.message ?? json?.message ?? 'Upload failed'), json?.error?.fields);
  return json;
}

export const uploadSyllabusPdf = (file: File, target: UploadTarget): Promise<Msg & { data: { id: number; existing: boolean } }> => sendFile('upload', file, { ...target });
/** A web page saved from the person's own browser. `pageUrl` is optional and only completes relative links. */
export const uploadSyllabusHtml = (file: File, target: UploadTarget, pageUrl: string): Promise<UrlImportResult> => sendFile('html', file, { ...target, page_url: pageUrl });
/** A person's own copy of a subject's syllabus PDF, when the site's link cannot be fetched. */
export const uploadSubjectCurriculum = (id: number, rowId: number, file: File): Promise<Msg> => sendFile(`${id}/rows/${rowId}/curriculum`, file, {});
