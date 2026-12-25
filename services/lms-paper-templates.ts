import { liveDelete, liveGet, livePost, livePut } from '@/lib/api/live';

export interface PaperLayout {
  title: string;
  subtitle: string;
  context: string;
  meta_left: string;
  meta_right: string;
  align: 'left' | 'center';
  font: 'serif' | 'sans';
  font_size: number;
  student_fields: string[];
  instructions: string[];
  group_by_type: boolean;
  show_marks: boolean;
  answer_lines: number;
  footer: string;
}
export interface PaperTemplate { id: number; name: string; settings: PaperLayout }
export interface PaperTemplateList { data: PaperTemplate[]; meta: { defaults: PaperLayout } }
/** `html` and `options` are cleaned by the server: only formatting tags and escaped text. */
export interface PrintQuestion { id: number; type: string; points: number; html: string; figures: string[]; options: string[] }
export interface PrintPaper {
  institute_name: string;
  paper_name: string;
  semester: string;
  subject: string;
  total_marks: number;
  time_allowed: number | null;
  questions: PrintQuestion[];
}

const base = 'lms/paper-templates';
export const fetchPaperTemplates = () => liveGet<PaperTemplateList>(base);
export const fetchPrintPaper = (id: number) => liveGet<{ data: PrintPaper }>(`${base}/paper/${id}`).then((r) => r.data);
export const savePaperTemplate = (id: number | null, body: { name: string; settings: PaperLayout }) =>
  id ? livePut<{ message: string }>(`${base}/${id}`, { ...body }) : livePost<{ message: string }>(base, { ...body });
export const deletePaperTemplate = (id: number) => liveDelete<{ message: string }>(`${base}/${id}`);
