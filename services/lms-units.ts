import { liveDelete, liveGet, livePost, livePut } from '@/lib/api/live';

/** Units of a curriculum plan and the learning outcomes of its chapters. */

export const BLOOM_LEVELS = ['remember', 'understand', 'apply', 'analyse', 'evaluate', 'create'] as const;
export type BloomLevel = (typeof BLOOM_LEVELS)[number];

export interface LearningOutcome { id: number; outcome: string; bloom_level: BloomLevel; sort_order: number }
export interface CurriculumUnit { id: number; unit_number: number; name: string; total_marks: number | null; planned_periods: number | null; chapter_ids: number[] }
export interface UnitChapter { id: number; name: string; outcomes: LearningOutcome[] }
export interface CurriculumUnitsData { units: CurriculumUnit[]; chapters: UnitChapter[] }

type Msg = { message: string };
const base = (plan: number) => `lms/curriculum-plans/${plan}`;

export const fetchCurriculumUnits = (plan: number) => liveGet<{ data: CurriculumUnitsData }>(`${base(plan)}/units`).then((r) => r.data);
export const saveUnit = (plan: number, id: number | null, body: Record<string, unknown>) => (id ? livePut<Msg>(`${base(plan)}/units/${id}`, body) : livePost<Msg>(`${base(plan)}/units`, body));
export const deleteUnit = (plan: number, id: number) => liveDelete<Msg>(`${base(plan)}/units/${id}`);
export const saveOutcome = (plan: number, id: number | null, body: Record<string, unknown>) => (id ? livePut<Msg>(`${base(plan)}/outcomes/${id}`, body) : livePost<Msg>(`${base(plan)}/outcomes`, body));
export const deleteOutcome = (plan: number, id: number) => liveDelete<Msg>(`${base(plan)}/outcomes/${id}`);
