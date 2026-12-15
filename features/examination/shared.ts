import { personName, rngFor } from '@/lib/mock/gen';

/** CBCS 10-point grade scale (legacy: result/GradeMaster + grade_master_data with breakoff and gp). */
export interface GradeBand { grade: string; label: string; min: number; max: number; gp: number }
export const GRADE_BANDS: GradeBand[] = [
  { grade: 'O', label: 'Outstanding', min: 90, max: 100, gp: 10 },
  { grade: 'A+', label: 'Excellent', min: 80, max: 89, gp: 9 },
  { grade: 'A', label: 'Very good', min: 70, max: 79, gp: 8 },
  { grade: 'B+', label: 'Good', min: 60, max: 69, gp: 7 },
  { grade: 'B', label: 'Above average', min: 50, max: 59, gp: 6 },
  { grade: 'C', label: 'Average', min: 45, max: 49, gp: 5 },
  { grade: 'P', label: 'Pass', min: 40, max: 44, gp: 4 },
  { grade: 'F', label: 'Fail', min: 0, max: 39, gp: 0 },
];
export const gradeFor = (pct: number): GradeBand => GRADE_BANDS.find((b) => pct >= b.min) ?? GRADE_BANDS[GRADE_BANDS.length - 1];

export interface Student { id: string; roll: string; name: string; enrollment: string }
/** Deterministic class list. Same seed -> same students. */
export function makeStudents(seed: string, n: number, programCode = 'CSE'): Student[] {
  const r = rngFor(`students|${seed}`);
  return Array.from({ length: n }, (_, i) => ({
    id: `${seed}-s${i}`,
    roll: String(i + 1).padStart(2, '0'),
    name: personName(r),
    enrollment: `EIT26${programCode}${String(1001 + i)}`,
  }));
}

export const PROGRAM_OPTIONS = ['B.Tech Computer Science', 'B.Tech Mechanical', 'B.Tech Electronics', 'MBA', 'BBA', 'M.Sc Chemistry'] as const;
export const EXAM_OPTIONS = ['End-semester examination, Dec 2026', 'Mid-semester examination, Sep 2026', 'Practical examination, Nov 2026', 'Supplementary examination, Jan 2027'] as const;
export const SEM_OPTIONS = ['1', '2', '3', '4', '5', '6', '7', '8'] as const;
export const DIV_OPTIONS = ['A', 'B', 'C'] as const;

export interface CourseDef { code: string; name: string; credits: number }
/** Semester 5, B.Tech Computer Science. */
export const SEM5_COURSES: CourseDef[] = [
  { code: 'CS501', name: 'Operating Systems', credits: 4 },
  { code: 'CS502', name: 'Database Systems', credits: 4 },
  { code: 'CS503', name: 'Machine Learning', credits: 3 },
  { code: 'CS504', name: 'Computer Networks', credits: 3 },
  { code: 'CS505', name: 'Software Engineering', credits: 3 },
  { code: 'CS506', name: 'Operating Systems laboratory', credits: 1.5 },
];

export const withIds = <T extends object>(prefix: string, arr: T[]): (T & { id: string })[] => arr.map((x, i) => ({ id: `${prefix}-${i}`, ...x }));
