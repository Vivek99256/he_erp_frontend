import { liveDelete, liveGet, livePost, livePut } from '@/lib/api/live';

export type HostelMasterKey = 'types' | 'hostels' | 'buildings' | 'floors' | 'rooms';
export type HostelMasterRow = { id: number } & Record<string, string | number | null | undefined>;

export interface HostelLookups {
  types: { id: number; hostel_type: string }[];
  hostels: { id: number; name: string; type: string | null; gender: 'M' | 'F' | null }[];
  buildings: { id: number; hostel_id: number; building_name: string; hostel_name: string | null }[];
  floors: { id: number; building_id: number; floor_name: string; building_name: string | null }[];
  rooms: { id: number; room_name: string; floor_name: string; building_name: string; hostel_id: number; occupants: number }[];
  categories: { id: number; title: string }[];
  profiles: { id: number; name: string; is_student: boolean }[];
}

export interface HostelVisitor {
  id: number; name: string; contact: string; email: string | null; coming_from: string; to_meet: string | null; relation: string;
  meet_date: string; in_time: string; out_time: string | null;
}

export interface AllocationPerson {
  id: number; name: string; code: string | null; mobile: string | null; gender: string | null; detail: string | null;
  allocation: { id: number; category_id: number | null; hostel_id: number; room_id: number; bed_no: string | null; locker_no: string | null; table_no: string | null; bedsheet_no: string | null } | null;
}
export interface AllocationResponse { data: AllocationPerson[]; meta: { page: number; per_page: number; total: number; last_page: number; is_student: boolean } }
export interface AllocationRowInput {
  user_id: number; hostel_id: number; room_id: number; bed_no: string; locker_no?: string; table_no?: string; bedsheet_no?: string; category_id?: number;
}
export interface AllocationSaveResult { message: string; data: { saved: number; skipped: { id: number; name: string; reason: string }[] } }

export interface AllocationReportRow {
  id: number; user_id: number; profile: string | null; hostel: string; building_name: string | null; floor_name: string | null; room_name: string;
  bed_no: string | null; locker_no: string | null; table_no: string | null; bedsheet_no: string | null; category: string | null;
  name: string; gender: string | null; mobile: string | null; enrollment_no: string | null; class: string | null;
}
export interface RoomReportRow { id: number; room_name: string; floor_name: string; building_name: string; hostel: string; hostel_type: string | null; occupants: number }

export const fetchHostelLookups = () => liveGet<{ data: HostelLookups }>('hostel/lookups').then((r) => r.data);

export const fetchHostelMaster = (m: HostelMasterKey) => liveGet<{ data: HostelMasterRow[] }>(`hostel/masters/${m}`).then((r) => r.data);
export const saveHostelMaster = (m: HostelMasterKey, id: number | null, body: Record<string, unknown>) =>
  id ? livePut<{ message: string }>(`hostel/masters/${m}/${id}`, body) : livePost<{ message: string }>(`hostel/masters/${m}`, body);
export const deleteHostelMaster = (m: HostelMasterKey, id: number) => liveDelete<{ message: string }>(`hostel/masters/${m}/${id}`);

export const fetchVisitors = (p: { from?: string; to?: string; q?: string }) =>
  liveGet<{ data: HostelVisitor[]; meta: { total: number; truncated: boolean } }>('hostel/visitors', p);
export const saveVisitor = (id: number | null, body: Record<string, unknown>) =>
  id ? livePut<{ message: string }>(`hostel/visitors/${id}`, body) : livePost<{ message: string }>('hostel/visitors', body);
export const deleteVisitor = (id: number) => liveDelete<{ message: string }>(`hostel/visitors/${id}`);

export const fetchAllocation = (p: Record<string, string | number | undefined>) => liveGet<AllocationResponse>('hostel/allocation', { ...p, per_page: 100 });
export const saveAllocation = (profile_id: number, rows: AllocationRowInput[]) => livePost<AllocationSaveResult>('hostel/allocation', { profile_id, rows });
export const vacateRoom = (id: number) => liveDelete<{ message: string }>(`hostel/allocation/${id}`);

export const fetchAllocationReport = (p: Record<string, string | undefined>) =>
  liveGet<{ data: AllocationReportRow[]; meta: { total: number; truncated: boolean } }>('hostel/reports/allocation', p);
export const fetchRoomReport = (p: Record<string, string | undefined>) =>
  liveGet<{ data: RoomReportRow[]; meta: { shown: number; rooms: number; occupied_rooms: number; vacant_rooms: number } }>('hostel/reports/rooms', p);
