'use client';
import { useQuery } from '@tanstack/react-query';
import { useLive } from '@/hooks/use-live';
import { fetchAcademicLookups } from '@/services/students';

/** Fetches institute/year/term-scoped academic lookups (sections, semesters, divisions, quotas, houses, batches, subjects). */
export function useAcademicLookups() {
  const { ready, institute_id, syear, term_id } = useLive();
  return useQuery({
    queryKey: ['live', 'lookups', 'academics', institute_id, syear, term_id],
    queryFn: fetchAcademicLookups,
    enabled: ready,
    staleTime: 60_000,
  });
}

/** Filters semesters/standards belonging to the selected academic section (`grade_id`). */
export function standardsForSection<T extends { grade_id: number }>(standards: T[], gradeId?: number | string) {
  const gid = Number(gradeId);
  if (!gid) return standards;
  return standards.filter((s) => s.grade_id === gid);
}

/** Filters divisions mapped to the selected semester/standard via `std_div_map`. */
export function divisionsForStandard(
  divisions: { id: number; name: string }[],
  map: { standard_id: number; division_id: number }[],
  standardId?: number | string,
) {
  const sid = Number(standardId);
  if (!sid) return divisions;
  const allowed = new Set(map.filter((m) => m.standard_id === sid).map((m) => m.division_id));
  if (allowed.size === 0) return divisions;
  return divisions.filter((d) => allowed.has(d.id));
}

/** Filters subjects strictly by selected semester (`standardId`), or by academic section (`gradeId`) when no semester is chosen. */
export function subjectsForScope<
  S extends { id: number; grade_id: number },
  Sub extends { id: number; standard_id: number; grade_id?: number | null },
>(subjects: Sub[], standards: S[], gradeId?: number | string, standardId?: number | string): Sub[] {
  const sid = Number(standardId);
  if (sid) {
    return subjects.filter((sub) => Number(sub.standard_id) === sid);
  }
  const gid = Number(gradeId);
  if (gid) {
    const allowedStds = new Set(standards.filter((st) => st.grade_id === gid).map((st) => st.id));
    const seen = new Set<number>();
    return subjects.filter((sub) => {
      const matches = Number(sub.grade_id) === gid || allowedStds.has(Number(sub.standard_id));
      if (!matches || seen.has(sub.id)) return false;
      seen.add(sub.id);
      return true;
    });
  }
  return subjects;
}
