import { liveDelete, liveGet, livePost, livePut, type LiveList } from '@/lib/api/live';

type Msg = { message: string };
type Named = { id: number; name: string };

export interface UserRow { id: number; user_name: string; name: string; email: string; mobile: string; employee_no: string | null; profile: string | null; active: boolean; can_open: boolean; can_deactivate: boolean }
export interface UserList { data: UserRow[]; meta: LiveList<UserRow>['meta'] & { manager: boolean } }
export interface RecordField { name: string; label: string; type: 'text' | 'number' | 'int' | 'money' | 'date' | 'select'; options: { value: string; label: string }[] | null }
export interface RecordType { key: string; label: string; fields: RecordField[] }
export interface UserLookups {
  manager: boolean; profiles: Named[]; filter_profiles: Named[]; categories: Named[]; religions: Named[]; blood_groups: Named[]; subjects: Named[]; standards: Named[];
  job_titles: Named[]; departments: Named[]; employees: Named[]; document_types: Named[]; record_types: RecordType[]; next_employee_no: string | null;
}
export type UserValues = Record<string, string | boolean | null>;
export type RecordRow = { id: number } & Record<string, string | number | null>;
export interface UserDetail {
  id: number; name: string; profile: string | null; self: boolean; has_photo: boolean;
  can: { personal: boolean; login: boolean; full: boolean; account: boolean; password: boolean };
  values: UserValues; records: Record<string, RecordRow[]>;
  documents: { id: number; title: string; type: string | null; date: string; url: string | null }[];
}

export const fetchUsers = (p: { q?: string; profile_id?: string; status?: string; page?: number; per_page?: number }) => liveGet<UserList>('people/users', p);
export const fetchUserLookups = () => liveGet<{ data: UserLookups }>('people/users/lookups').then((r) => r.data);
export const fetchUser = (id: number) => liveGet<{ data: UserDetail }>(`people/users/${id}`).then((r) => r.data);
export const fetchUserPhoto = (id: number) => liveGet<{ data: { mime: string; content: string } }>(`people/users/${id}/photo`).then((r) => `data:${r.data.mime};base64,${r.data.content}`);
export const createUser = (body: Record<string, unknown>) => livePost<Msg & { data: { id: number } }>('people/users', body);
export const updateUser = (id: number, body: Record<string, unknown>) => livePut<Msg>(`people/users/${id}`, body);
export const resetUserPassword = (id: number, password: string) => livePost<Msg>(`people/users/${id}/password`, { password });
export const deactivateUser = (id: number) => liveDelete<Msg>(`people/users/${id}`);
export const saveUserRecord = (id: number, type: string, record: number | null, body: Record<string, string>) =>
  record ? livePut<Msg>(`people/users/${id}/records/${type}/${record}`, body) : livePost<Msg>(`people/users/${id}/records/${type}`, body);
export const deleteUserRecord = (id: number, type: string, record: number) => liveDelete<Msg>(`people/users/${id}/records/${type}/${record}`);
export const addUserDocument = (id: number, body: { document_type_id: number; document_title: string; file: { file_name: string; content: string } }) => livePost<Msg>(`people/users/${id}/documents`, body);
export const deleteUserDocument = (id: number, document: number) => liveDelete<Msg>(`people/users/${id}/documents/${document}`);
