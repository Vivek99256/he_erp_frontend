import { liveDelete, liveGet, livePost, livePut } from '@/lib/api/live';

/** API of the front-desk pages (Laravel routes/modules/desk.php). */
export interface Msg { message: string; id?: number | null }

export interface SmsTemplate {
  id: number; template_name: string; template_id: string; sender_id: string; template_content: string; sort_order: number; status: 'Y' | 'N';
}
export type SmsTemplateBody = Omit<SmsTemplate, 'id'>;
export const fetchSmsTemplates = () => liveGet<{ data: SmsTemplate[] }>('desk/sms-templates').then((r) => r.data);
export const saveSmsTemplate = (id: number | null, body: SmsTemplateBody) =>
  (id ? livePut<Msg>(`desk/sms-templates/${id}`, body) : livePost<Msg>('desk/sms-templates', body));
export const deleteSmsTemplate = (id: number) => liveDelete<Msg>(`desk/sms-templates/${id}`);

export interface ParentMessage {
  id: number; date: string; title: string; message: string; reply: string; reply_on: string | null; reply_by: string;
  student_name: string; enrollment_no: string | null; mobile: string | null; standard: string; division: string;
}
export const fetchParentMessages = (params: Record<string, string>) => liveGet<{ data: ParentMessage[] }>('desk/parent-messages', params).then((r) => r.data);
export const replyToParent = (id: number, reply: string) => livePut<Msg>(`desk/parent-messages/${id}/reply`, { reply });

export interface HomeworkRow {
  id: number; enrollment_no: string | null; student_name: string; std_div: string; mobile: string | null; homework_date: string | null;
  title: string | null; description: string | null; submission_date: string | null; submission_remarks: string | null;
  submitted: boolean; taken_by: string | null; has_file: boolean;
}
export const fetchHomeworkLookups = () => liveGet<{ data: { subjects: { id: number; name: string }[] } }>('desk/homework-report/lookups').then((r) => r.data);
export const fetchHomeworkReport = (params: Record<string, string>) => liveGet<{ data: HomeworkRow[] }>('desk/homework-report', params).then((r) => r.data);
export const fetchHomeworkFile = (id: number) => liveGet<{ data: { name: string; mime: string; content: string } }>(`desk/homework-report/${id}/file`).then((r) => r.data);

