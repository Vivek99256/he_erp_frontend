import { liveDelete, liveGet, livePost, livePut, type LiveList } from '@/lib/api/live';

/** People & Competency > Capability Intelligence > Roles, Tasks & Skills. */
export type LibraryKind = 'jobrole' | 'task' | 'skill' | 'knowledge' | 'ability' | 'attitude' | 'behaviour' | 'thinking';
export type LibraryRow = { id: number } & Record<string, string | number | null>;
export interface LibraryMeta {
  counts: Record<LibraryKind, number>;
  categories: Partial<Record<LibraryKind, Record<string, string[]>>>;
  roles: { id: number; name: string; department: string | null }[];
  departments: string[]; sub_departments: string[]; micro_categories: string[]; work_functions: string[];
}
export type LibraryFilters = Record<string, string | number | undefined>;

export const fetchLibraryMeta = () => liveGet<{ data: LibraryMeta }>('role-library/meta').then((r) => r.data);
export const fetchLibrary = (kind: LibraryKind, p: LibraryFilters) => liveGet<LiveList<LibraryRow>>(`role-library/${kind}`, p);
export const exportLibrary = (kind: LibraryKind, p: LibraryFilters) => liveGet<{ data: LibraryRow[] }>(`role-library/${kind}/export`, p).then((r) => r.data);
export const saveLibraryRow = (kind: LibraryKind, id: number | null, body: Record<string, unknown>) =>
  id ? livePut<{ message: string }>(`role-library/${kind}/${id}`, body) : livePost<{ message: string }>(`role-library/${kind}`, body);
export const deleteLibraryRow = (kind: LibraryKind, id: number) => liveDelete<{ message: string }>(`role-library/${kind}/${id}`);
export const renameCategory = (kind: LibraryKind, body: { category: string; sub_category?: string; name: string }) =>
  livePut<{ message: string }>(`role-library/${kind}/categories`, body);
