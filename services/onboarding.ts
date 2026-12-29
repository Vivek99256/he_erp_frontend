import { liveDelete, liveGet, livePost, livePut } from '@/lib/api/live';

/** People & Competency > Talent Management > Onboarding. */
type Saved = { message: string };
type Named = { id: number; name: string };
export interface Journey {
  id: number; employee_id: number | null; offer_id: number | null; candidate_name: string; candidate_email: string | null; candidate_phone: string | null;
  department_id: number | null; department: string | null; location: string | null; position: string | null; joining_date: string | null; stage: string; status: string;
  buddy_id: number | null; buddy: string | null; manager_id: number | null; manager: string | null; probation_start: string | null; probation_end: string | null;
  extension_end: string | null; confirmation_status: 'pending' | 'extended' | 'confirmed' | 'terminated'; confirmed_on: string | null; confirmation_notes: string | null;
  notes: string | null; tasks_total: number; tasks_done: number;
}
export type Item = { id: number } & Record<string, string | number | boolean | null>;
export interface JourneyDetail extends Omit<Journey, 'notes'> {
  stages: Item[]; tasks: Item[]; documents: Item[]; notes: Item[]; assets: Item[]; benefits: Item[];
}
export interface TaskRow { id: number; journey_id: number; title: string; category: string | null; owner: string | null; due_date: string | null; status: string }
export interface OnboardingData { journeys: Journey[]; tasks: TaskRow[]; options: { staff: Named[]; departments: Named[]; offers: Named[] } }
export type Kind = 'tasks' | 'documents' | 'notes' | 'assets' | 'benefits';

export const fetchOnboarding = () => liveGet<{ data: OnboardingData }>('onboarding').then((r) => r.data);
export const fetchJourney = (id: number) => liveGet<{ data: JourneyDetail }>(`onboarding/${id}`).then((r) => r.data);
export const saveJourney = (id: number | null, body: Record<string, unknown>) => (id ? livePut<Saved>(`onboarding/${id}`, body) : livePost<Saved>('onboarding', body));
export const deleteJourney = (id: number) => liveDelete<Saved>(`onboarding/${id}`);
export const saveStage = (id: number, body: Record<string, unknown>) => livePut<Saved>(`onboarding/stages/${id}`, body);
export const saveItem = (journey: number, kind: Kind, id: number | null, body: Record<string, unknown>) =>
  (id ? livePut<Saved>(`onboarding/${kind}/${id}`, body) : livePost<Saved>(`onboarding/${journey}/${kind}`, body));
export const deleteItem = (kind: Kind, id: number) => liveDelete<Saved>(`onboarding/${kind}/${id}`);
export const fetchDocument = (id: number) => liveGet<{ data: { name: string; data: string } }>(`onboarding/documents/${id}/file`).then((r) => r.data);
export const probationAction = (id: number, body: Record<string, unknown>) => livePost<Saved>(`onboarding/${id}/probation`, body);
