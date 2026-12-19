'use client';
import * as React from 'react';
import { Field } from '@/components/ui/field';
import { Select } from '@/components/ui/select';
import { divisionsForStandard, standardsForSection, useAcademicLookups } from '@/hooks/use-academic-lookups';
import type { AcademicLookups } from '@/services/students';

export interface AcademicScopeValue {
  gradeId: string;
  standardId: string;
  divisionId: string;
}

export const EMPTY_ACADEMIC_SCOPE: AcademicScopeValue = {
  gradeId: '',
  standardId: '',
  divisionId: '',
};

export interface AcademicScopeSelectsProps {
  /** Controlled selection (`gradeId`, `standardId`, `divisionId`). */
  value: AcademicScopeValue;
  /** Called with cascading resets when Section, Semester, or Division changes. */
  onChange: (next: AcademicScopeValue) => void;
  /** Optional pre-loaded lookups; if omitted, uses `useAcademicLookups()`. */
  lookups?: AcademicLookups;
  showSection?: boolean;
  showDivision?: boolean;
  required?: { grade?: boolean; standard?: boolean; division?: boolean };
  labels?: { grade?: string; standard?: string; division?: string };
  allLabels?: { grade?: string; standard?: string; division?: string };
  /** When true, omits the "Select / All" empty option on Semester (useful for screens requiring a semester). */
  requireSemesterOption?: boolean;
  disabled?: boolean;
  fieldClassName?: string;
}

/**
 * Reusable cascading Section -> Semester -> Division dropdown set.
 * Renders the Field controls directly in a Fragment so callers can lay them out inside any flex row or grid.
 */
export function AcademicScopeSelects({
  value,
  onChange,
  lookups: externalLookups,
  showSection = true,
  showDivision = true,
  required,
  labels,
  allLabels,
  requireSemesterOption = false,
  disabled,
  fieldClassName,
}: AcademicScopeSelectsProps) {
  const { data: fetchedLookups } = useAcademicLookups();
  const lookups = externalLookups ?? fetchedLookups;

  const semesterOpts = React.useMemo(
    () => standardsForSection(lookups?.standards ?? [], value.gradeId),
    [lookups, value.gradeId],
  );
  const divisionOpts = React.useMemo(
    () => divisionsForStandard(lookups?.divisions ?? [], lookups?.std_div_map ?? [], value.standardId),
    [lookups, value.standardId],
  );

  const sectionOptions = React.useMemo(
    () => [
      { value: '__all', label: allLabels?.grade ?? 'Select' },
      ...(lookups?.sections ?? []).map((s) => ({ value: String(s.id), label: s.title })),
    ],
    [lookups, allLabels?.grade],
  );

  const semesterOptions = React.useMemo(() => {
    const items = semesterOpts.map((s) => ({ value: String(s.id), label: s.name }));
    return requireSemesterOption ? items : [{ value: '__all', label: allLabels?.standard ?? 'Select' }, ...items];
  }, [semesterOpts, requireSemesterOption, allLabels?.standard]);

  const divisionOptions = React.useMemo(
    () => [
      { value: '__all', label: allLabels?.division ?? 'Select' },
      ...divisionOpts.map((d) => ({ value: String(d.id), label: d.name })),
    ],
    [divisionOpts, allLabels?.division],
  );

  return (
    <>
      {showSection && (
        <Field label={labels?.grade ?? 'Section'} required={required?.grade} disabled={disabled} className={fieldClassName}>
          {(a) => (
            <Select
              {...a}
              value={value.gradeId || '__all'}
              onValueChange={(v) =>
                onChange({
                  gradeId: v === '__all' ? '' : v,
                  standardId: '',
                  divisionId: '',
                })
              }
              options={sectionOptions}
            />
          )}
        </Field>
      )}
      <Field label={labels?.standard ?? 'Semester'} required={required?.standard} disabled={disabled} className={fieldClassName}>
        {(a) => (
          <Select
            {...a}
            value={requireSemesterOption ? value.standardId : value.standardId || '__all'}
            onValueChange={(v) =>
              onChange({
                ...value,
                standardId: v === '__all' ? '' : v,
                divisionId: '',
              })
            }
            options={semesterOptions}
          />
        )}
      </Field>
      {showDivision && (
        <Field label={labels?.division ?? 'Division'} required={required?.division} disabled={disabled} className={fieldClassName}>
          {(a) => (
            <Select
              {...a}
              value={value.divisionId || '__all'}
              onValueChange={(v) =>
                onChange({
                  ...value,
                  divisionId: v === '__all' ? '' : v,
                })
              }
              options={divisionOptions}
            />
          )}
        </Field>
      )}
    </>
  );
}
