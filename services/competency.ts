import { liveDelete, liveGet, livePost, livePut, type LiveList } from '@/lib/api/live';

/** People & Competency > Capability Intelligence > Competency Library. */
export const KINDS = ['knowledge', 'ability', 'skill', 'behaviour', 'attitude'] as const;
export type Kind = (typeof KINDS)[number];

export interface Competency {
  id: number; name: string; code: string; description: string | null; framework_id: number | null; category: string | null;
  competency_type: string | null; proficiency_level: string | null; status: string | null; approve_status: string | null;
  created_at: string | null; updated_at: string | null; items_count: number;
}
export interface CompetencyDetail extends Competency {
  items: { id: number; kasba_type: Kind; item_label: string; weight: string }[];
  levels: { level: number; descriptor: string | null; indicators: string | null }[];
  details: Record<string, string | null>;
}
export interface CompetencyOptions { frameworks: { id: number; name: string }[]; categories: string[]; departments: string[]; level_names: string[] }
export interface CompetencyImportRow { name: string; code?: string; description?: string; competency_type?: string }
export interface CompetencyImportResult { created: number; skipped: { row: number; name: string; reason: string }[]; errors: { row: number; name: string; reason: string }[] }
export type CompetencyFilters = Record<string, string | number | undefined>;

export const fetchCompetencies = (p: CompetencyFilters) => liveGet<LiveList<Competency>>('competency-library', p);
export const fetchCompetency = (id: number) => liveGet<{ data: CompetencyDetail }>(`competency-library/${id}`).then((r) => r.data);
export const fetchCompetencyOptions = () => liveGet<{ data: CompetencyOptions }>('competency-library/options').then((r) => r.data);
export const exportCompetencies = (p: CompetencyFilters) => liveGet<{ data: Competency[] }>('competency-library/export', p).then((r) => r.data);
export const saveCompetency = (id: number | null, body: Record<string, unknown>) =>
  id ? livePut<{ message: string }>(`competency-library/${id}`, body) : livePost<{ message: string }>('competency-library', body);
export const deleteCompetency = (id: number) => liveDelete<{ message: string }>(`competency-library/${id}`);
export const cloneCompetency = (id: number) => livePost<{ message: string }>(`competency-library/${id}/clone`, {});
export const archiveCompetency = (id: number, restore: boolean) => livePut<{ message: string }>(`competency-library/${id}/archive`, { restore });
export const importCompetencies = (rows: CompetencyImportRow[]) =>
  livePost<{ message: string; data: CompetencyImportResult }>('competency-library/import', { rows });

/* Frameworks & Requirements */
export interface FrameworkMember { id: number; name: string; code: string; target: number | null; items: { kasba_type: Kind; title: string; weight: number }[] }
export interface Framework {
  id: number; name: string; description: string | null; version: string; status: 'draft' | 'active' | 'archived';
  jobrole_id: number | null; jobrole: string | null; updated_at: string | null; competencies: FrameworkMember[];
}
export interface FrameworkSummary {
  total_competencies: number; unfiled: number; orphan_targets: number; roles_mapped: number; total_roles: number; coverage_percent: number;
  latest_published: string | null; last_updated: string | null;
}
export interface Level { level: number; name: string; description: string | null }
export interface FrameworkOptions { roles: { id: number; name: string }[]; competencies: { id: number; name: string }[]; levels: Level[] }
export interface Requirement { competency_id: number; name: string; code?: string; required_proficiency: number; is_mandatory: boolean }
export interface RequirementGrid { roles: { id: number; name: string }[]; competencies: { id: number; name: string }[]; cells: Record<string, number> }

export const fetchFrameworks = () => liveGet<{ data: Framework[]; meta: FrameworkSummary }>('competency-frameworks');
export const fetchFrameworkOptions = () => liveGet<{ data: FrameworkOptions }>('competency-frameworks/options').then((r) => r.data);
export const saveFramework = (id: number | null, body: Record<string, unknown>) =>
  id ? livePut<{ message: string }>(`competency-frameworks/${id}`, body) : livePost<{ message: string }>('competency-frameworks', body);
export const deleteFramework = (id: number) => liveDelete<{ message: string }>(`competency-frameworks/${id}`);
export const cloneFramework = (id: number) => livePost<{ message: string }>(`competency-frameworks/${id}/clone`, {});
export const saveFrameworkDefaults = (id: number, items: { competency_id: number; required_proficiency: number | null }[]) =>
  livePut<{ message: string }>(`competency-frameworks/${id}/defaults`, { items });
export const adoptFramework = (id: number, jobrole_id: number) => livePost<{ message: string }>(`competency-frameworks/${id}/adopt`, { jobrole_id });
export const fetchRequirements = (jobrole_id: number) => liveGet<{ data: Requirement[] }>('competency-requirements', { jobrole_id }).then((r) => r.data);
export const saveRequirements = (jobrole_id: number, items: Requirement[]) => livePut<{ message: string }>('competency-requirements', { jobrole_id, items });
export const fetchRequirementGrid = () => liveGet<{ data: RequirementGrid }>('competency-requirements/grid').then((r) => r.data);
export const saveLevel = (level: number, body: { name: string; description: string }) => livePut<{ message: string }>(`competency-levels/${level}`, body);

/* Role Explorer */
export interface ExplorerRole { id: number; name: string; competencies: number }
export interface RoleNeeds {
  role: { id: number; name: string; description: string | null };
  requirements: { competency_id: number; name: string; level: number | null; is_mandatory: boolean; item_count: number }[];
  groups: { kind: Kind; items: { name: string; competencies: { competency_id: number; name: string; level: number | null }[] }[] }[];
  counts: { competencies: number; items: number; shared_items: number };
  not_counted: number; level_names: string[];
}
export const fetchExplorerRoles = (search: string) => liveGet<{ data: ExplorerRole[] }>('competency-roles', { search }).then((r) => r.data);
export const fetchRoleNeeds = (id: number) => liveGet<{ data: RoleNeeds }>(`competency-roles/${id}/needs`).then((r) => r.data);
