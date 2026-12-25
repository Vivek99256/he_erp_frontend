import { liveDelete, liveGet, livePost } from '@/lib/api/live';

/** LMS + PAL > PAL. */

export interface PersonalMark { id: number; syear: number; standard: string; subject: string; exam: string; total: number; obtain: number }

export const fetchPersonalMarks = (student_id: number) => liveGet<{ data: PersonalMark[] }>('lms/personalize-marks', { student_id }).then((r) => r.data);
export const savePersonalMarks = (b: { student_id: number; standard_id: number; rows: { subject: string; exam: string; total: number; obtain: number }[] }) => livePost<{ message: string }>('lms/personalize-marks', b);
export const deletePersonalMark = (id: number) => liveDelete<{ message: string }>(`lms/personalize-marks/${id}`);
