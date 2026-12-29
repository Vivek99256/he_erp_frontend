import { liveGet } from '@/lib/api/live';

/** People & Competency > Capability Intelligence > Capability Progress. */
export interface RosterRow { user_id: number; name: string; department: string | null; jobrole: string | null; changes: number; improvements: number; competencies_moved: number; last_changed_at: string | null }
export interface Progress {
  name: string; score: number | null;
  competencies: { id: number; name: string; code: string; required: number | null; mandatory: boolean; level: number | null; coverage: number; self_only: boolean; changes: number; last_changed_at: string | null }[];
  history: { id: number; competency: string | null; item: string | null; old: number | null; new: number | null; source: string; changed_at: string; changed_by: string | null }[];
}
export const fetchRoster = () => liveGet<{ data: RosterRow[] }>('capability-progress/roster').then((r) => r.data);
export const fetchProgress = (user: number) => liveGet<{ data: Progress }>(`capability-progress?user_id=${user}`).then((r) => r.data);
