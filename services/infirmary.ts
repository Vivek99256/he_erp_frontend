import { liveDelete, liveGet, livePost, livePut } from '@/lib/api/live';

type Msg = { message: string };
export interface InfirmaryVisit {
  id: number; student_id: number; student: string; enrollment_no: string | null; case_no: string | null; doctor_name: string | null; doctor_contact: string | null;
  date: string | null; complaint: string | null; symptoms: string | null; disease: string | null; treatments: string | null; close_date: string | null; health_center: string | null; syear: number;
}
export interface InfirmaryList { data: InfirmaryVisit[]; meta: { page: number; per_page: number; total: number; open: number; last_page: number; next_case_no: number | null } }
export interface InfirmaryBody {
  student_id: number; medical_case_no?: string; doctor_name?: string; doctor_contact?: string; date: string; complaint?: string; symptoms?: string; disease?: string; treatments?: string; medical_close_date?: string; health_center?: string;
}
export const fetchInfirmary = (p: { q?: string; status?: string; page?: number; per_page?: number }) => liveGet<InfirmaryList>('students/infirmary', p);
export const fetchInfirmaryStudents = (q: string) => liveGet<{ data: { id: number; name: string; enrollment_no: string | null; class: string | null }[] }>('students/infirmary/students', { q }).then((r) => r.data);
export const saveInfirmary = (id: number | null, body: Partial<InfirmaryBody>) => (id ? livePut<Msg>(`students/infirmary/${id}`, body) : livePost<Msg>('students/infirmary', body));
export const deleteInfirmary = (id: number) => liveDelete<Msg>(`students/infirmary/${id}`);
