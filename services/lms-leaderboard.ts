import { liveDelete, liveGet, livePost, livePut } from '@/lib/api/live';

/** LMS + PAL > Engagement: Leader Board and Leader Board Master (api/v1 lms/leaderboard*). */
export interface LbModule { moduleName: string; label: string; icon: string; description: string; points: number; entries: { date: string; points: number }[] }
export interface LbRanking { rank: number; userId: number; name: string; points: number; avatarUrl: string; isCurrentUser: boolean }
export interface LeaderBoard {
  hasData: boolean; syear: number; totalPoints: number; rank: number | null; classSize: number; medal: string;
  standardName: string; sectionName: string; modules: LbModule[]; toppers: LbRanking[];
}
export interface LbFilterOptions { syears: number[]; standards: { id: number; name: string }[]; modules: { value: string; label: string }[] }
export interface LbRankingPage { items: LbRanking[]; page: number; perPage: number; total: number; lastPage: number }

interface RankingRow { rank: number; user_id: number; student_name: string; total_points: number; avatar_url: string; is_current_user: boolean }
interface SummaryRow {
  has_data: boolean; syear: number;
  learner: { total_points: number; rank: number | null; class_size: number; medal: string; standard_name: string | null; section_name: string | null };
  modules: { module_name: string; label: string; icon: string | null; description: string | null; points: number; entries: { date: string; points: number }[] }[];
  toppers: RankingRow[];
}

const ranking = (r: RankingRow): LbRanking => ({ rank: r.rank, userId: r.user_id, name: r.student_name.trim() || 'Unnamed learner', points: r.total_points, avatarUrl: r.avatar_url, isCurrentUser: r.is_current_user });

export async function fetchLeaderBoard(syear?: string): Promise<LeaderBoard> {
  const { data } = await liveGet<{ data: SummaryRow }>('lms/leaderboard', { syear, top_limit: 10 });
  const l = data.learner;
  return {
    hasData: data.has_data, syear: data.syear, totalPoints: l.total_points, rank: l.rank, classSize: l.class_size, medal: l.medal,
    standardName: l.standard_name ?? '', sectionName: l.section_name ?? '',
    modules: data.modules.map((m) => ({ moduleName: m.module_name, label: m.label, icon: m.icon ?? '', description: m.description ?? '', points: m.points, entries: m.entries })),
    toppers: data.toppers.map(ranking),
  };
}

export const fetchLbFilterOptions = () => liveGet<{ data: LbFilterOptions }>('lms/leaderboard/filters').then((r) => r.data);

export async function fetchLbRankings(f: { syear?: string; standardId?: string; moduleName?: string; page?: number; perPage?: number }): Promise<LbRankingPage> {
  const res = await liveGet<{ data: RankingRow[]; meta: { current_page: number; per_page: number; total: number; last_page: number } }>('lms/leaderboard/rankings', {
    syear: f.syear, standard_id: f.standardId, module_name: f.moduleName, page: f.page ?? 1, per_page: f.perPage ?? 20,
  });
  return { items: res.data.map(ranking), page: res.meta.current_page, perPage: res.meta.per_page, total: res.meta.total, lastPage: res.meta.last_page };
}

export interface LbMasterRow {
  id: number; grade_id: number | null; grade_name: string; standard_id: number | null; standard_name: string;
  module_name: string; per_value: number; points: number; icon: string; description: string; status: number;
}
export interface LbClass { id: number; name: string; grade_id: number; grade_name: string; in_term: boolean }
export interface LbMasterInput { gradeId: string; standardId: string; moduleName: string; perValue: string; description: string; points: string; icon: string; showHide: boolean }

export const MODULE_OPTIONS = [
  { value: 'login', label: 'Login' },
  { value: 'exampass', label: 'Exam Passed' },
  { value: 'examfail', label: 'Exam Failed' },
  { value: 'homework', label: 'Homework' },
];
/** Modules where `per_value` (percentage) applies. */
export const PER_VALUE_MODULES = ['exampass', 'examfail'];
/** FontAwesome code points stored in lb_master.icon, with readable labels. */
export const ICON_OPTIONS = [
  { value: 'xf091', label: 'Trophy' },
  { value: 'xf005', label: 'Star' },
  { value: 'xf089', label: 'Half Star' },
  { value: 'xf118', label: 'Good' },
  { value: 'xf164', label: 'Thumbs Up' },
  { value: 'xf165', label: 'Thumbs Down' },
  { value: 'xf11a', label: 'Bad' },
];
export const moduleLabel = (value: string) => MODULE_OPTIONS.find((m) => m.value === value)?.label ?? value;
export const iconLabel = (value: string) => ICON_OPTIONS.find((i) => i.value === value)?.label ?? value;

export const fetchLbMasters = () => liveGet<{ data: LbMasterRow[]; meta: { classes: LbClass[] } }>('lms/leaderboard-rules');

export async function saveLbMaster(input: LbMasterInput, id?: number): Promise<string> {
  const body = {
    grade_id: Number(input.gradeId), standard_id: Number(input.standardId), module_name: input.moduleName, description: input.description,
    points: Number(input.points || 0), icon: input.icon, status: input.showHide,
    per_value: PER_VALUE_MODULES.includes(input.moduleName) ? Number(input.perValue || 0) : null,
  };
  const res = id ? await livePut<{ message: string }>(`lms/leaderboard-rules/${id}`, body) : await livePost<{ message: string }>('lms/leaderboard-rules', body);
  return res.message;
}

export const deleteLbMaster = (id: number) => liveDelete<{ message: string }>(`lms/leaderboard-rules/${id}`).then((r) => r.message);
