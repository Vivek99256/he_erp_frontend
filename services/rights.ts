import { liveGet, livePut } from '@/lib/api/live';

export type RightKey = 'view' | 'add' | 'edit' | 'delete';
export const RIGHT_KEYS: RightKey[] = ['view', 'add', 'edit', 'delete'];

export interface RightsProfile { id: number; name: string; users: number; pages: number }
export interface RightsMenu {
  id: number; parent_id: number | null; name: string; page: boolean;
  view: boolean; add: boolean; edit: boolean; delete: boolean;
  can_view: boolean; can_add: boolean; can_edit: boolean; can_delete: boolean;
  /** user-wise rights only: the profile's own rights on this menu */
  profile?: Record<RightKey, boolean>;
  source?: 'own' | 'profile' | 'none';
}
export interface RightsUser { id: number; name: string; user_name: string; profile_id: number; profile: string; own_rows: number }
export interface UserRights {
  user: { id: number; name: string; user_name: string; profile_id: number; profile: string; read_only: boolean; is_mine: boolean; own_rows: number };
  menus: RightsMenu[];
}
export interface ProfileRights {
  profile: { id: number; name: string; super_admin: boolean; read_only: boolean; is_mine: boolean };
  menus: RightsMenu[];
}

export const fetchRightsProfiles = () => liveGet<{ data: RightsProfile[] }>('rights/profiles').then((r) => r.data);
export const fetchProfileRights = (id: number) => liveGet<{ data: ProfileRights }>(`rights/profiles/${id}`).then((r) => r.data);
export const saveProfileRights = (id: number, rights: { menu_id: number; view: boolean; add: boolean; edit: boolean; delete: boolean }[]) =>
  livePut<{ message: string; data?: { changed: number } }>(`rights/profiles/${id}`, { rights });

export const fetchRightsUsers = (p: { profile_id?: number; search?: string }) => liveGet<{ data: RightsUser[] }>('rights/users', p).then((r) => r.data);
export const fetchUserRights = (id: number) => liveGet<{ data: UserRights }>(`rights/users/${id}`).then((r) => r.data);
export const saveUserRights = (id: number, rights: { menu_id: number; view: boolean; add: boolean; edit: boolean; delete: boolean }[]) =>
  livePut<{ message: string; data?: { changed: number } }>(`rights/users/${id}`, { rights });
