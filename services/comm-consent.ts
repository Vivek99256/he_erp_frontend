import { liveDelete, liveGet, livePost, livePut } from '@/lib/api/live';
import type { Meta, Paged } from './comm-content';

type Msg = { message: string };
type Params = Record<string, string | number | undefined>;

// consent
export interface ClassStudent { id: number; name: string; enrollment_no: string | null; standard: string | null; division: string | null; mobile: string | null }
export interface ConsentRow { id: number; title: string; date: string; accountable: boolean; status: string | null; amount: string | null; student: string; enrollment_no: string | null; mobile: string | null; standard: string | null; division: string | null; created_by: string | null }
export const fetchConsentStudents = (p: { standard_id: number; division_id: number }) => liveGet<{ data: ClassStudent[] }>('comm/consents/students', p).then((r) => r.data);
export const saveConsent = (body: { standard_id: number; division_id: number; student_ids: number[]; title: string; date: string; accountable_status: string }) => livePost<Msg>('comm/consents', body);
export const fetchConsents = (mode: 'report' | 'removable', p: Params) => liveGet<Paged<ConsentRow>>(`comm/consents/${mode}`, p);
export const deleteConsents = (ids: number[]) => livePost<Msg>('comm/consents/delete', { ids, confirm: true });

// parent meetings
export interface PtmSlot { id: number; date: string; title: string; from: string; to: string; standard_id: number; division_id: number; grade_id: number; standard: string | null; division: string | null; bookings: number }
export const fetchSlots = (p: Params) => liveGet<{ data: PtmSlot[]; meta: Meta }>('comm/ptm/slots', p);
export const addSlots = (body: { standard_id: number; division_id: number; title: string; date: string; slots: { from: string; to: string }[] }) => livePost<Msg>('comm/ptm/slots', body);
export const updateSlot = (id: number, body: { standard_id: number; division_id: number; title: string; date: string; from: string; to: string }) => livePut<Msg>(`comm/ptm/slots/${id}`, body);
export const deleteSlot = (id: number) => liveDelete<Msg>(`comm/ptm/slots/${id}`);

export interface AttendanceRow { student_id: number; name: string; enrollment_no: string | null; mobile: string | null; booking_id: number | null; slot_id: number | null; confirm_status: string | null; status: 'Yes' | 'No' | null; remarks: string | null }
export interface AttendanceData { data: AttendanceRow[]; meta: { dates: string[]; slots: { id: number; title: string; from: string; to: string }[] } }
export const fetchAttendance = (p: { standard_id: number; division_id: number; date?: string }) => liveGet<AttendanceData>('comm/ptm/attendance', p);
export const saveAttendance = (body: { standard_id: number; division_id: number; date: string; rows: { student_id: number; slot_id: number; booking_id: number | null; status: string; remarks: string }[] }) => livePost<Msg>('comm/ptm/attendance', body);

// programme outcome indicators
export interface Indicator { id: number; grade_id: number; standard_id: number; subject_id: number; chapter_id: number; outcome_id: number; indicator: string; sort_order: number | null; availability: boolean; show: boolean; grade: string | null; standard: string | null; subject: string | null; chapter: string | null; outcome: string | null; outcome_code: string | null }
export interface IndicatorBody { standard_id: number; subject_id: number; chapter_id: number; outcome_id: number; indicator: string; sort_order: string; availability: boolean; show: boolean }
export const fetchIndicators = (p: Params) => liveGet<Paged<Indicator>>('comm/indicators', p);
export const fetchIndicatorSubjects = (standard_id: number) => liveGet<{ data: { id: number; name: string }[] }>('comm/indicators/subjects', { standard_id }).then((r) => r.data);
export const fetchIndicatorChapters = (standard_id: number, subject_id: number) => liveGet<{ data: { id: number; name: string }[] }>('comm/indicators/chapters', { standard_id, subject_id }).then((r) => r.data);
export const fetchIndicatorOutcomes = (standard_id: number, chapter_id: number) => liveGet<{ data: { id: number; title: string; short_code: string | null }[] }>('comm/indicators/outcomes', { standard_id, chapter_id }).then((r) => r.data);
export const saveIndicator = (id: number | null, body: IndicatorBody) => (id ? livePut<Msg>(`comm/indicators/${id}`, body) : livePost<Msg>('comm/indicators', body));
export const deleteIndicator = (id: number) => liveDelete<Msg>(`comm/indicators/${id}`);
