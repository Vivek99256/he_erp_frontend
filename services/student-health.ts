import { liveDelete, liveGet, livePost, livePut } from '@/lib/api/live';

type Msg = { message: string };
export interface HealthRecord { id: number; student_id: number; student: string; enrollment_no: string | null; doctor_name: string | null; doctor_contact: string | null; date: string | null; has_file: boolean; file_type: string | null; file_size: number | null }
export interface HealthList { data: HealthRecord[]; meta: { page: number; per_page: number; total: number; last_page: number } }
/** file: a new document, null to remove the stored one, left out to keep it */
export interface HealthBody { student_id?: number; date?: string; doctor_name?: string; doctor_contact?: string; file?: { file_name: string; content: string } | null }
export const fetchHealth = (p: { q?: string; page?: number; per_page?: number }) => liveGet<HealthList>('students/health', p);
export const fetchHealthFile = (id: number) => liveGet<{ data: { name: string; mime: string; content: string } }>(`students/health/${id}/file`).then((r) => r.data);
export const saveHealth = (id: number | null, body: HealthBody) => (id ? livePut<Msg>(`students/health/${id}`, body) : livePost<Msg>('students/health', body));
export const deleteHealth = (id: number) => liveDelete<Msg>(`students/health/${id}`);
