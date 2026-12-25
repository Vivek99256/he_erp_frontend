'use client';
import * as React from 'react';
import { useQuery } from '@tanstack/react-query';
import { AcademicScopeSelects, EMPTY_ACADEMIC_SCOPE } from '@/components/filters/academic-scope-selects';
import { Field } from '@/components/ui/field';
import { Select } from '@/components/ui/select';
import { useAcademicLookups } from '@/hooks/use-academic-lookups';
import { useLive } from '@/hooks/use-live';
import { fetchObeLookups } from '@/services/obe';

export function useObeLookups() {
  const { ready } = useLive();
  const q = useQuery({ queryKey: ['live', 'obe-lookups'], queryFn: fetchObeLookups, enabled: ready });
  return { ready, ...q, grades: q.data?.grades ?? [], standards: q.data?.standards ?? [], subjects: q.data?.subjects ?? [] };
}

/** Semester ids of the header's term, for pickers built on the OBE lists. */
export function useTermStandards() {
  const academics = useAcademicLookups();
  return new Set((academics.data?.standards ?? []).map((s) => s.id));
}

/** Section > Semester > Subject pickers; only the header term's semesters, cleared when the header changes. */
export function useClassSubject() {
  const lk = useObeLookups();
  const { institute_id, syear, term_id } = useLive();
  const [scope, setScope] = React.useState(EMPTY_ACADEMIC_SCOPE);
  const [sub, setSub] = React.useState('');
  const std = scope.standardId;
  const subjects = lk.subjects.filter((s) => String(s.standard_id) === std);
  React.useEffect(() => { setScope(EMPTY_ACADEMIC_SCOPE); }, [institute_id, syear, term_id]);
  React.useEffect(() => { setSub(''); }, [std]);
  const picker = (
    <>
      <AcademicScopeSelects value={scope} onChange={setScope} showDivision={false} required={{ standard: true }} allLabels={{ grade: 'All sections', standard: 'Choose a semester' }} />
      <Field label="Subject" required>{(a) => <Select {...a} value={sub || undefined} placeholder="Choose" disabled={!std} onValueChange={setSub} options={subjects.map((s) => ({ value: String(s.subject_id), label: s.name }))} />}</Field>
    </>
  );
  return { lk, std, sub, picker, complete: !!(std && sub) };
}

export const num = (n: number | null | undefined, d = 2) => (n == null ? '-' : n.toFixed(d));
