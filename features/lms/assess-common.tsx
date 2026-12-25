'use client';
import * as React from 'react';
import { useQuery } from '@tanstack/react-query';
import { AcademicScopeSelects } from '@/components/filters/academic-scope-selects';
import { Field } from '@/components/ui/field';
import { Select, type Option } from '@/components/ui/select';
import { useLive } from '@/hooks/use-live';
import { fetchAssessLookups } from '@/services/lms';
import { NONE, SCOPE_LABELS, useLmsLookups, useTermScope } from './common';

export function useAssessLookups() {
  const { ready } = useLive();
  const q = useQuery({ queryKey: ['live', 'lms-assess-lookups'], queryFn: fetchAssessLookups, enabled: ready });
  return { ready, ...q, lk: q.data };
}

/** Semester, division and subject choices, with "all" for division and subject. Used to filter and to set work. */
export function useClassPick(opts: { allSubjects?: boolean; allDivisions?: boolean } = {}) {
  const { allSubjects = true, allDivisions = true } = opts;
  const { lk } = useLmsLookups();
  const { ready } = useAssessLookups();
  const { scope, setScope, standards: stdOptions } = useTermScope(lk);
  const standard = scope.standardId;
  const [subject, setSub] = React.useState(allSubjects ? NONE : '');
  React.useEffect(() => { setSub(allSubjects ? NONE : ''); }, [standard, allSubjects]);
  const subOptions: Option[] = (lk?.subjects ?? []).filter((x) => String(x.standard_id) === standard).map((x) => ({ value: String(x.subject_id), label: x.name }));
  const picker = (
    <div className={`grid gap-3 sm:grid-cols-2 ${allDivisions ? 'lg:grid-cols-4' : 'lg:grid-cols-3'}`}>
      <AcademicScopeSelects value={scope} onChange={setScope} showDivision={allDivisions} allLabels={SCOPE_LABELS} />
      <Field label="Subject">{(a) => <Select {...a} value={subject || undefined} disabled={!standard} onValueChange={setSub} options={allSubjects ? [{ value: NONE, label: 'All subjects' }, ...subOptions] : subOptions} placeholder="Choose a subject" />}</Field>
    </div>
  );
  return {
    ready, picker, stdOptions,
    standard: standard ? Number(standard) : undefined,
    division: scope.divisionId ? Number(scope.divisionId) : undefined,
    subject: subject && subject !== NONE ? Number(subject) : undefined,
  };
}
