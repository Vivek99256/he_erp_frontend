'use client';
import * as React from 'react';
import { useLive } from '@/hooks/use-live';

/**
 * Section > Semester > Division for a filter form that only stores the semester and division: keeps the chosen
 * section, and clears all three when the institute, year or term changes in the header.
 */
export function useScopeFilter(standardId: string, divisionId: string, set: (standardId: string, divisionId: string) => void) {
  const { institute_id, syear, term_id } = useLive();
  const [gradeId, setGradeId] = React.useState('');
  const clear = React.useRef(set);
  clear.current = set;
  const scope = `${institute_id}|${syear}|${term_id}`;
  const seen = React.useRef(scope);
  React.useEffect(() => {
    if (seen.current === scope) return;
    seen.current = scope;
    setGradeId('');
    clear.current('', '');
  }, [scope]);
  return {
    value: { gradeId, standardId, divisionId },
    onChange: (next: { gradeId: string; standardId: string; divisionId: string }) => { setGradeId(next.gradeId); set(next.standardId, next.divisionId); },
  };
}
