import { liveDelete, liveGet, livePost, livePut } from '@/lib/api/live';

export interface BlueprintRow {
  id: string;
  question_type: string;
  label: string;
  question_numbers: string;
  count: number;
  subparts: number;
  marks_each: number;
  total_marks: number;
  note: string;
}
export interface BlueprintSection { id: string; name: string; note: string; rows: BlueprintRow[] }
export interface ContentWeight { id: string; name: string; chapter_id: number | null; marks: number; weight_pct: number; note: string }
export interface CompetencyWeight { id: string; code: string; label: string; weight_pct: number }
export interface BlueprintDefinition {
  version: number;
  sections: BlueprintSection[];
  content_weightage: ContentWeight[];
  competency_distribution: CompetencyWeight[];
  difficulty_distribution: { easy: number; average: number; difficult: number };
  internal_choice_pct: number;
  notes: string;
}
export interface Blueprint {
  id: number;
  name: string;
  description: string | null;
  assessment_type: string | null;
  standard_id: number;
  standard: string;
  subject_id: number;
  subject: string | null;
  total_marks: number;
  duration_minutes: number | null;
  status: string;
  version: number;
  definition: BlueprintDefinition;
  warnings: string[];
}
export interface BlueprintList { data: Blueprint[]; meta: { question_types: Record<string, string>; assessment_types: string[]; statuses: string[] } }

const base = 'lms/assessment-blueprints';
export const fetchBlueprints = (p: Record<string, number | undefined>) => liveGet<BlueprintList>(base, p);
export const saveBlueprint = (id: number | null, body: Record<string, unknown>) =>
  id ? livePut<{ message: string }>(`${base}/${id}`, body) : livePost<{ message: string }>(base, body);
export const cloneBlueprint = (id: number) => livePost<{ message: string }>(`${base}/${id}/clone`, {});
export const deleteBlueprint = (id: number) => liveDelete<{ message: string }>(`${base}/${id}`);
