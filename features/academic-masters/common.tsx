'use client';
import * as React from 'react';
import { useQuery } from '@tanstack/react-query';
import { EMPTY_ACADEMIC_SCOPE, type AcademicScopeValue } from '@/components/filters/academic-scope-selects';
import { useLive } from '@/hooks/use-live';
import { fetchMasterLookups } from '@/services/academic-masters';

/** The Section > Semester > Division selection of a master screen; cleared when the institute, year or term in the header changes. */
export function useHeaderScope() {
  const { institute_id, syear, term_id } = useLive();
  const [scope, setScope] = React.useState<AcademicScopeValue>(EMPTY_ACADEMIC_SCOPE);
  React.useEffect(() => { setScope(EMPTY_ACADEMIC_SCOPE); }, [institute_id, syear, term_id]);
  return [scope, setScope] as const;
}

export function useMasterLookups() {
  const { ready, institute_id } = useLive();
  return useQuery({ queryKey: ['live', 'academic-master-lookups', institute_id], queryFn: fetchMasterLookups, enabled: ready, staleTime: 60_000, retry: false });
}

/** Semester / division rows are cut by the header's term in the lookups; the picked scope filters a loaded list here. */
export function inScope(scope: AcademicScopeValue, r: { grade_id?: number; standard_id: number; division_id?: number }) {
  return (!scope.gradeId || String(r.grade_id) === scope.gradeId) && (!scope.standardId || String(r.standard_id) === scope.standardId) && (!scope.divisionId || String(r.division_id) === scope.divisionId);
}

export const SCOPE_ALL = { grade: 'All sections', standard: 'All semesters', division: 'All divisions' };
export const SCOPE_PICK = { grade: 'Select section', standard: 'Select semester', division: 'Select division' };
