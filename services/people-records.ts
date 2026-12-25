import { liveDelete, liveGet, livePost, livePut, type LiveList } from '@/lib/api/live';

type Msg = { message: string };

// ── Vaccination and height / weight ──
export type MedicalKind = 'vaccinations' | 'height-weight';
export interface MedicalRow {
  id: number; student_id: number; student: string; enrollment_no: string | null; doctor_name: string | null; doctor_contact: string | null; date: string | null; syear: number;
  vaccination_type?: string | null; note?: string | null; height?: string | null; weight?: string | null;
}
export interface MedicalList { data: MedicalRow[]; meta: LiveList<MedicalRow>['meta'] & { students: number } }
export const fetchMedical = (kind: MedicalKind, p: { q?: string; page?: number; per_page?: number }) => liveGet<MedicalList>(`people/${kind}`, p);
export const saveMedical = (kind: MedicalKind, id: number | null, body: Record<string, string | number>) => (id ? livePut<Msg>(`people/${kind}/${id}`, body) : livePost<Msg>(`people/${kind}`, body));
export const deleteMedical = (kind: MedicalKind, id: number) => liveDelete<Msg>(`people/${kind}/${id}`);

// ── Class based screens ──
export interface ClassParams { [k: string]: string | number | undefined; standard_id: string; division_id?: string }
export interface RosterStudent { id: number; name: string; enrollment_no: string | null; class: string }
export const fetchDisciplineRoster = (p: ClassParams) => liveGet<{ data: (RosterStudent & { mobile: string | null })[]; categories: string[] }>('people/discipline/roster', p);
export interface Remark { id: number; student: string; enrollment_no: string | null; category: string; message: string; date: string; by: string }
export const fetchRemarks = (p: { q?: string; page?: number; per_page?: number }) => liveGet<LiveList<Remark>>('people/discipline', p);
export const saveRemarks = (standard_id: number, items: { student_id: number; category: string; message: string }[]) => livePost<Msg>('people/discipline', { standard_id, items });

export interface PlacementStudent extends RosterStudent { latest: { status: string | null; company: string | null; job_role: string | null; salary: string | null; date: string } | null }
export const fetchPlacementRoster = (p: ClassParams) => liveGet<{ data: PlacementStudent[]; statuses: { id: number; title: string }[] }>('people/placement-status/roster', p);
export const savePlacement = (standard_id: number, items: { student_id: number; status_id: number; company: string; job_role: string; salary: string }[]) => livePost<Msg>('people/placement-status', { standard_id, items });

// ── Training and placement register ──
export interface TrainingEntry {
  id: number; type: string; mode: string; status: string; placement_title: string | null; date: string | null; organized_by: string | null; location: string | null; description: string | null;
  eligible_course: string | null; eligible_branch: string | null; passing_year: string | null; deadline_registration: string | null; jobrole: string | null; joining_date: string | null; feedback: string | null;
}
export interface TrainingList extends LiveList<TrainingEntry> { options: { types: string[]; modes: string[]; statuses: string[] } }
export const fetchTraining = (p: { q?: string; type?: string; status?: string; page?: number; per_page?: number }) => liveGet<TrainingList>('people/training', p);
export const saveTraining = (id: number | null, body: Record<string, string>) => (id ? livePut<Msg>(`people/training/${id}`, body) : livePost<Msg>('people/training', body));
export const deleteTraining = (id: number) => liveDelete<Msg>(`people/training/${id}`);

// ── I-cards ──
export interface CardInstitute { name: string; address: string; phone: string; logo: string | null }
export interface CardPerson {
  id: number; name: string; photo: string | null; mobile: string | null; gender: string | null; address: string; dob: string | null; blood_group: string | null;
  enrollment_no?: string | null; roll_no?: number | string | null; class?: string; father_name?: string | null; mother_name?: string | null; mother_mobile?: string | null;
  driver_name?: string | null; driver_mobile?: string | null; vehicle_number?: string | null;
  employee_no?: string | null; profile?: string | null; department?: string | null; email?: string | null;
}
export interface CardData { data: CardPerson[]; institute: CardInstitute; academic_year: string }
export const fetchDrivers = () => liveGet<{ data: { drivers: { id: number; name: string }[] } }>('people/student-cards/lookups').then((r) => r.data.drivers);
export const fetchStudentCards = (p: ClassParams & { driver_id?: string }) => liveGet<CardData>('people/student-cards', p);
export const fetchStaffProfiles = () => liveGet<{ data: { id: number; name: string }[] }>('people/staff-cards/profiles').then((r) => r.data);
export const fetchStaffCards = (profile_id: string) => liveGet<CardData>('people/staff-cards', { profile_id });

// ── Lecturer transfer ──
export interface Teacher { id: number; name: string; active: boolean; lecturer: boolean; lectures: number }
export interface TransferLecture { id: number; day: string; period: string | null; class: string; subject: string | null; type: string | null; room: string | null; clash: boolean }
export const fetchTeachers = () => liveGet<{ data: Teacher[] }>('people/teacher-transfer/teachers').then((r) => r.data);
export const fetchTransferPreview = (from_teacher_id: string, to_teacher_id: string) => liveGet<{ data: TransferLecture[] }>('people/teacher-transfer/preview', { from_teacher_id, to_teacher_id }).then((r) => r.data);
export const transferLectures = (from_teacher_id: number, to_teacher_id: number) => livePost<Msg>('people/teacher-transfer', { from_teacher_id, to_teacher_id, confirm: true });

// ── Student migration ──
export interface MigrationLookups {
  from_institute: string; from_year: number; institutes: { id: number; name: string }[]; modules: { key: string; label: string }[]; years: number[];
  sections: { id: number; title: string }[]; standards: { id: number; name: string; grade_id: number }[]; divisions: { standard_id: number; id: number; name: string }[];
}
export const fetchMigrationLookups = (to_institute_id?: string) => liveGet<{ data: MigrationLookups }>('people/migration/lookups', { to_institute_id }).then((r) => r.data);
export const fetchMigrationStudents = (p: ClassParams) => liveGet<{ data: (RosterStudent & { fees_paid: boolean })[] }>('people/migration/students', p).then((r) => r.data);
export const migrateStudents = (body: { student_ids: number[]; from_standard_id?: number; to_institute_id: number; to_year: number; to_grade_id: number; to_standard_id: number; to_division_id: number; modules: string[]; confirm: true }) => livePost<Msg>('people/migration', body);
