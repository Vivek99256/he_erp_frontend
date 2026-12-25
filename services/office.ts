import { liveDelete, liveGet, livePost, livePut } from '@/lib/api/live';

type Msg = { message: string };
type Created = Msg & { data?: { id?: number; number?: number } };
export type UploadBody = { file_name: string; content: string };
/** file / photo: a new upload, null to remove the stored one, left out to keep it */
export type Upload = UploadBody | null;
export interface FileData { name: string; mime: string; content: string }
export interface PageMeta { page: number; per_page: number; total: number; last_page: number }

export interface OfficeLookups {
  places: { id: number; title: string }[];
  file_locations: { id: number; title: string; file_location: string | null }[];
  petty_titles: { id: number; title: string }[];
  visitor_types: { id: number; title: string }[];
  staff: { id: number; name: string }[];
  academic_year: string;
}
export const fetchOfficeLookups = () => liveGet<{ data: OfficeLookups }>('office/lookups').then((r) => r.data);
export const fetchOfficeFile = (path: string) => liveGet<{ data: FileData }>(path).then((r) => r.data);

// small masters
export type MasterKind = 'places' | 'file-locations' | 'petty-titles';
export type MasterRow = { id: number; used: number; title: string; description?: string | null; file_code?: string | null; file_location?: string | null };
export const fetchMasters = (kind: MasterKind) => liveGet<{ data: MasterRow[] }>(`office/${kind}`).then((r) => r.data);
export const saveMaster = (kind: MasterKind, id: number | null, body: Record<string, string>) => (id ? livePut<Msg>(`office/${kind}/${id}`, body) : livePost<Created>(`office/${kind}`, body));
export const deleteMaster = (kind: MasterKind, id: number) => liveDelete<Msg>(`office/${kind}/${id}`);

// inward / outward
export type RegisterKind = 'inward' | 'outward';
export interface RegisterRow { id: number; number: string; date: string; academic_year: string | null; title: string; description: string | null; place_id: number; place: string | null; file_location_id: number; file_name: string | null; file_location: string | null; has_file: boolean; file_type: string | null }
export interface RegisterList { data: RegisterRow[]; meta: PageMeta & { next_number: number } }
export interface RegisterBody { place_id: number; file_location_id: number; title: string; description: string; date: string; academic_year: string; file?: Upload }
export const fetchRegister = (kind: RegisterKind, p: { q?: string; from?: string; to?: string; page?: number; per_page?: number }) => liveGet<RegisterList>(`office/${kind}`, p);
export const saveRegister = (kind: RegisterKind, id: number | null, body: Partial<RegisterBody>) => (id ? livePut<Msg>(`office/${kind}/${id}`, body) : livePost<Created>(`office/${kind}`, body));
export const deleteRegister = (kind: RegisterKind, id: number) => liveDelete<Msg>(`office/${kind}/${id}`);

// petty cash
export interface PettyRow { id: number; date: string; title_id: number; title: string; amount: number; description: string | null; entered_by: string | null; has_file: boolean; file_type: string | null }
export interface PettyList { data: PettyRow[]; meta: PageMeta & { amount_total: number } }
export const fetchPetty = (p: { from?: string; to?: string; title_id?: string; q?: string; page?: number; per_page?: number }) => liveGet<PettyList>('office/petty-cash', p);
export const savePetty = (id: number | null, body: { title_id?: number; date?: string; amount?: number; description?: string; file?: Upload }) => (id ? livePut<Msg>(`office/petty-cash/${id}`, body) : livePost<Created>('office/petty-cash', body));
export const deletePetty = (id: number) => liveDelete<Msg>(`office/petty-cash/${id}`);

// visitors
export interface VisitorRow { id: number; appointment_type: string; visitor_type_id: number; visitor_type: string | null; name: string; contact: string; email: string | null; coming_from: string | null; to_meet_id: number | null; to_meet: string | null; relation: string | null; purpose: string | null; visitor_idcard: string | null; has_photo: boolean; date: string; in_time: string | null; out_time: string | null; inside: boolean }
export interface VisitorBody { appointment_type?: string; visitor_type?: number; name?: string; contact?: string; email?: string; coming_from?: string; to_meet?: number; relation?: string; purpose?: string; visitor_idcard?: string; meet_date?: string; in_time?: string; photo?: Upload }
export const fetchVisitors = (p: { date?: string; q?: string; status?: string }) => liveGet<{ data: VisitorRow[]; meta: { date: string } }>('office/visitors', p);
export const saveVisitor = (id: number | null, body: VisitorBody) => (id ? livePut<Msg>(`office/visitors/${id}`, body) : livePost<Created>('office/visitors', body));
export const checkOutVisitor = (id: number) => livePost<Msg & { data: { out_time: string } }>(`office/visitors/${id}/check-out`, {});
export const deleteVisitor = (id: number) => liveDelete<Msg>(`office/visitors/${id}`);

// front desk (student visits)
export interface DeskRow { id: number; visitor_type: string | null; visitor_type_label: string | null; date: string | null; in_time: string | null; out_time: string | null; title: string | null; description: string | null; student_id: number | null; student: string | null; enrollment_no: string | null; to_whom_meet_id: number | null; to_whom_meet: string | null; has_photo: boolean }
export interface DeskList { data: DeskRow[]; meta: PageMeta }
export interface DeskBody { visitor_type?: string; title?: string; description?: string; student_id?: number; to_whom_meet?: number; date?: string; in_time?: string; out_time?: string | null; photo?: Upload }
export const fetchDesk = (p: { q?: string; from?: string; to?: string; page?: number; per_page?: number }) => liveGet<DeskList>('office/front-desk', p);
export const saveDesk = (id: number | null, body: DeskBody) => (id ? livePut<Msg>(`office/front-desk/${id}`, body) : livePost<Created>('office/front-desk', body));
export const deleteDesk = (id: number) => liveDelete<Msg>(`office/front-desk/${id}`);
