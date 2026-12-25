import { liveDelete, liveGet, livePost, livePut } from '@/lib/api/live';

type Msg = { message: string; data?: { id?: number; count?: number; seated?: number; rooms?: number; room_id?: number; seat_no?: number } };

export interface SeatingLookups {
  standards: { id: number; name: string }[];
  terms: { id: number; name: string }[];
  exams: { id: number; title: string; standard_id: number; term_id: number }[];
}
export interface ExamRoom { id: number; name: string; building: string | null; capacity: number; active: boolean; used: number }
export interface SeatRow { seat_no: number; student_id: number; name: string; enrollment_no: string | null; roll_no: string | null; division: string | null; eligible: boolean }
export interface PlanRoom { id: number; name: string; building: string | null; capacity: number; seats: SeatRow[] }
export interface Unseated { student_id: number; name: string; enrollment_no: string | null; roll_no: string | null; division: string | null }
export interface SeatingPlan {
  exam: { id: number; title: string; standard: string | null; term: string | null; syear: number };
  sittings: { key: string; date: string | null; papers: string[]; seated: number }[];
  sitting: string;
  counts: { eligible: number; seated: number; unseated: number; stale: number };
  rooms: PlanRoom[];
  unseated: Unseated[];
  free_rooms: { id: number; name: string; building: string | null; capacity: number; taken: number }[];
}

export const fetchSeatingLookups = () => liveGet<{ data: SeatingLookups }>('exam/seating/lookups').then((r) => r.data);
export const fetchExamRooms = () => liveGet<{ data: ExamRoom[] }>('exam/seating/rooms').then((r) => r.data);
export const addExamRoom = (b: { name: string; building?: string; capacity: number }) => livePost<Msg>('exam/seating/rooms', b);
export const updateExamRoom = (id: number, b: { name: string; building?: string; capacity: number; active: boolean }) => livePut<Msg>(`exam/seating/rooms/${id}`, b);
export const deleteExamRoom = (id: number) => liveDelete<Msg>(`exam/seating/rooms/${id}`);
export const fetchSeatingPlan = (p: { exam_id: number; sitting?: string }) => liveGet<{ data: SeatingPlan }>('exam/seating/plan', p).then((r) => r.data);
export const generateSeating = (b: { exam_id: number; sitting: string; room_ids: number[]; mode: 'roll' | 'mixed'; replace: boolean }) => livePost<Msg>('exam/seating/generate', b);
export const moveStudent = (b: { exam_id: number; sitting: string; student_id: number; room_id: number; seat_no?: number }) => livePost<Msg>('exam/seating/move', b);
export const clearSeating = (p: { exam_id: number; sitting: string; student_id?: number }) => liveDelete<Msg>('exam/seating/plan', p);
