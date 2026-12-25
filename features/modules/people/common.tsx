'use client';
import * as React from 'react';
import { AcademicScopeSelects, EMPTY_ACADEMIC_SCOPE } from '@/components/filters/academic-scope-selects';
import { Card } from '@/components/ui/card';
import { useLive } from '@/hooks/use-live';
import { LiveError } from '@/lib/api/live';

export const PAGE_SIZES = [25, 50, 100];

/** Section > Semester > Division for the header's institute, year and term; cleared when any of those change. */
export function useClassScope() {
  const { institute_id, syear, term_id } = useLive();
  const [scope, setScope] = React.useState(EMPTY_ACADEMIC_SCOPE);
  React.useEffect(() => { setScope(EMPTY_ACADEMIC_SCOPE); }, [institute_id, syear, term_id]);
  const params = { standard_id: scope.standardId, division_id: scope.divisionId || undefined };
  return { scope, setScope, params, key: [institute_id, syear, term_id, scope.standardId, scope.divisionId] as const };
}

export function ClassFilter({ value, onChange, children }: { value: typeof EMPTY_ACADEMIC_SCOPE; onChange: (v: typeof EMPTY_ACADEMIC_SCOPE) => void; children?: React.ReactNode }) {
  return (
    <Card className="grid gap-3 p-3.5 sm:grid-cols-2 lg:grid-cols-4">
      <AcademicScopeSelects value={value} onChange={onChange} allLabels={{ grade: 'All sections', standard: 'Choose a semester', division: 'All divisions' }} required={{ standard: true }} />
      {children}
    </Card>
  );
}

/** Field errors of a failed save, one message per field. */
export function fieldErrors(err: unknown): Record<string, string> {
  return err instanceof LiveError && err.fields ? Object.fromEntries(Object.entries(err.fields).map(([k, x]) => [k, x[0]])) : {};
}
