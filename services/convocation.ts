import { liveDelete, liveGet, livePost, livePut } from '@/lib/api/live';

type Msg = { message: string; data?: { id?: number; count?: number } };

export type RegStatus = 'Submitted' | 'Approved' | 'Rejected';
export type DispatchStatus = 'Pending' | 'Dispatched' | 'Delivered';
export type DegreeMode = 'In-person' | 'By post';

export interface ConvocationLookups {
  standards: { id: number; name: string }[];
  divisions: { id: number; name: string }[];
  convocations: { id: number; title: string; convocation_date: string; fee: number; closed: boolean }[];
}
export interface ConvocationEvent {
  id: number; title: string; convocation_date: string; venue: string | null; fee: number; last_date: string | null; closed: boolean;
  registered: number; approved: number; attending: number;
}
export interface Registration {
  id: number; passing_year: string; email: string | null; permanent_address: string | null; temporary_address: string | null; degree_mode: DegreeMode;
  attending: boolean; fee_amount: number; fee_paid: boolean; payment_ref: string | null; status: RegStatus; decision_remarks: string | null; decided_at: string | null;
  dispatch_status: DispatchStatus; dispatch_note: string | null; dispatch_date: string | null; remarks: string | null;
}
export interface RegStudent {
  student_id: number; name: string; enrollment_no: string | null; roll_no: string | null; division: string | null;
  defaults: { email: string | null; passing_year: string; address: string | null };
  registration: Registration | null;
}
export interface RegList {
  convocation: { id: number; title: string; convocation_date: string; venue: string | null; fee: number; last_date: string | null; closed: boolean };
  standard: string;
  counts: { total: number; none: number; submitted: number; approved: number; rejected: number; attending: number; fee_collected: number; dispatched: number; delivered: number };
  truncated: boolean;
  students: RegStudent[];
}
export type EventBody = { title: string; convocation_date: string; venue?: string; fee: number; last_date?: string; closed: boolean };

export const fetchConvocationLookups = () => liveGet<{ data: ConvocationLookups }>('convocation/lookups').then((r) => r.data);
export const fetchConvocations = () => liveGet<{ data: ConvocationEvent[] }>('convocation/events').then((r) => r.data);
export const addConvocation = (b: EventBody) => livePost<Msg>('convocation/events', b);
export const updateConvocation = (id: number, b: EventBody) => livePut<Msg>(`convocation/events/${id}`, b);
export const deleteConvocation = (id: number) => liveDelete<Msg>(`convocation/events/${id}`);
export const fetchRegistrations = (p: { convocation_id: number; standard_id: number; division_id?: number; status?: string; search?: string }) =>
  liveGet<{ data: RegList }>('convocation/registrations', p).then((r) => r.data);
export const saveRegistration = (b: {
  convocation_id: number; standard_id: number; student_id: number; passing_year: string; email?: string; permanent_address?: string; temporary_address?: string;
  degree_mode: DegreeMode; attending: boolean; fee_amount: number; fee_paid: boolean; payment_ref?: string; remarks?: string;
}) => livePost<Msg>('convocation/registrations', b);
export const decideRegistrations = (b: { ids: number[]; decision: 'approve' | 'reject'; remarks?: string }) => livePost<Msg>('convocation/registrations/decide', b);
export const trackDegrees = (b: { ids: number[]; status: DispatchStatus; note?: string; date?: string }) => livePost<Msg>('convocation/registrations/dispatch', b);
export const deleteRegistration = (id: number) => liveDelete<Msg>(`convocation/registrations/${id}`);
