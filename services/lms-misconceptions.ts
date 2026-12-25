import { liveDelete, liveGet, livePost, livePut } from '@/lib/api/live';

/** PAL common mistakes and the material that corrects them. */

export const MATERIAL_FORMATS = [
  { value: 'text', label: 'Explanation' },
  { value: 'worked_example', label: 'Worked example' },
  { value: 'video', label: 'Video' },
  { value: 'diagram', label: 'Diagram' },
  { value: 'practice', label: 'Practice questions' },
  { value: 'activity', label: 'Activity' },
];
export const PRIORITIES = [{ value: '1', label: 'High' }, { value: '2', label: 'Medium' }, { value: '3', label: 'Low' }];

export interface Corrective { id: number; title: string; body: string | null; media_url: string | null; format: string; minutes: number | null }
export interface CommonMistake {
  id: number; standard_id: number; standard: string; subject_id: number; subject: string | null; chapter_id: number | null; chapter: string | null;
  tag: string; description: string; error_pattern: string | null; corrective_action: string | null; priority_level: number; quality_status: 'draft' | 'approved'; correctives: Corrective[];
}

type Msg = { message: string };
const base = 'lms/misconceptions';

export const fetchMistakes = (p: Record<string, string | number | undefined>) => liveGet<{ data: CommonMistake[] }>(base, p).then((r) => r.data);
export const saveMistake = (id: number | null, body: Record<string, unknown>) => (id ? livePut<Msg>(`${base}/${id}`, body) : livePost<Msg>(base, body));
export const setMistakeStatus = (id: number, status: 'draft' | 'approved') => livePut<Msg>(`${base}/${id}/status`, { status });
export const deleteMistake = (id: number) => liveDelete<Msg>(`${base}/${id}`);
export const addCorrective = (id: number, body: Record<string, unknown>) => livePost<Msg>(`${base}/${id}/correctives`, body);
export const deleteCorrective = (id: number, corrective: number) => liveDelete<Msg>(`${base}/${id}/correctives/${corrective}`);
