import { liveDelete, liveGet, livePost, livePut } from '@/lib/api/live';

export type MasterKey = 'shifts' | 'staff' | 'vehicles' | 'routes' | 'stops' | 'rates';

/** One row of any transport master; the columns present depend on the master. */
export type MasterRow = { id: number } & Record<string, string | number | null | undefined>;

export interface TransportLookups {
  shifts: { id: number; shift_title: string }[];
  drivers: { id: number; name: string }[];
  conductors: { id: number; name: string }[];
  vehicle_types: string[];
  vehicles: { id: number; title: string; vehicle_number: string; school_shift: number; sitting_capacity: number; shift_title: string | null }[];
  routes: { id: number; route_name: string }[];
  stops: { id: number; stop_name: string }[];
}

export interface RouteBusLink { id: number; route_id: number; bus_id: number; route_name: string; bus_title: string; vehicle_number: string; shift_title: string | null }
export interface RouteStopLink { id: number; route_id: number; stop_id: number; route_name: string; stop_name: string; pickuptime: string | null; droptime: string | null }

export interface BusOption {
  id: number; title: string; vehicle_number: string; shift_id: number | null; shift_title: string | null; capacity: number;
  pickup_count: number; drop_count: number; seats_left_pickup: number; seats_left_drop: number;
}

export interface MappingStudent {
  id: number; enrollment_no: string | null; name: string; mobile: string | null; roll_no: string | number | null; standard: string | null; division: string | null;
  mapped: boolean; from_bus_id: number | null; from_stop: number | null; to_bus_id: number | null; to_stop: number | null;
}

export interface MappingResponse {
  data: MappingStudent[];
  meta: { page: number; per_page: number; total: number; last_page: number; buses: BusOption[]; stops_by_bus: Record<string, { id: number; stop_name: string }[]> };
}

export interface MappingRowInput { student_id: number; from_bus_id: number; from_stop: number; to_bus_id?: number; to_stop?: number }
export interface MappingSaveResult { message: string; data: { saved: number; skipped: { id: number; reason: string }[] } }

export interface VanRow {
  id: number; enrollment_no: string | null; name: string; mobile: string | null; class: string; bus: string; vehicle_number: string;
  shift: string | null; stop: string; driver: string | null; driver_mobile: string | null; conductor: string | null;
}
export interface VanSummaryRow extends BusOption { driver: string | null; driver_mobile: string | null; conductor: string | null; routes: string | null }

export const fetchTransportLookups = () => liveGet<{ data: TransportLookups }>('transport/lookups').then((r) => r.data);

export const fetchMaster = (master: MasterKey) => liveGet<{ data: MasterRow[] }>(`transport/masters/${master}`).then((r) => r.data);
export const saveMaster = (master: MasterKey, id: number | null, body: Record<string, unknown>) =>
  id ? livePut<{ message: string }>(`transport/masters/${master}/${id}`, body) : livePost<{ message: string }>(`transport/masters/${master}`, body);
export const deleteMaster = (master: MasterKey, id: number) => liveDelete<{ message: string }>(`transport/masters/${master}/${id}`);

export const fetchRouteBuses = () => liveGet<{ data: RouteBusLink[] }>('transport/links/buses').then((r) => r.data);
export const fetchRouteStops = () => liveGet<{ data: RouteStopLink[] }>('transport/links/stops').then((r) => r.data);
export const addRouteBus = (body: { route_id: number; bus_id: number }) => livePost<{ message: string }>('transport/links/buses', body);
export const addRouteStop = (body: { route_id: number; stop_id: number; pickuptime?: string; droptime?: string }) => livePost<{ message: string }>('transport/links/stops', body);
export const saveRouteStopTimes = (id: number, body: { pickuptime: string | null; droptime: string | null }) => livePut<{ message: string }>(`transport/links/stops/${id}`, body);
export const deleteRouteLink = (kind: 'buses' | 'stops', id: number) => liveDelete<{ message: string }>(`transport/links/${kind}/${id}`);

export const fetchMapping = (params: { standard_id?: string; division_id?: string; q?: string; mapped?: string; stop_id?: string; page?: number }) =>
  liveGet<MappingResponse>('transport/mapping', { ...params, per_page: 100 });
export const saveMapping = (rows: MappingRowInput[]) => livePost<MappingSaveResult>('transport/mapping', { rows });
export const unmapStudent = (studentId: number) => liveDelete<{ message: string }>(`transport/mapping/${studentId}`);

export const fetchVanWise = (params: { direction: 'pickup' | 'drop'; shift_id?: string; bus_id?: string; route_id?: string; stop_id?: string; q?: string }) =>
  liveGet<{ data: VanRow[]; meta: { total: number; truncated: boolean; direction: string } }>('transport/reports/van-wise', params);
export const fetchVanSummary = () =>
  liveGet<{ data: VanSummaryRow[]; meta: { vehicles: number; capacity: number; pickup_riders: number; drop_riders: number; unrouted_vehicles: number } }>('transport/reports/van-summary');
