'use client';
import * as React from 'react';
import { useQuery } from '@tanstack/react-query';
import { Download, Search, Users } from 'lucide-react';
import {
  AcademicScopeSelects,
  EMPTY_ACADEMIC_SCOPE,
  type AcademicScopeValue,
} from '@/components/filters/academic-scope-selects';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Field } from '@/components/ui/field';
import { DatePicker } from '@/components/ui/pickers';
import { Select } from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { subjectsForScope, useAcademicLookups } from '@/hooks/use-academic-lookups';
import { useLive } from '@/hooks/use-live';
import {
  fetchMonthToMonthAttendance,
  fetchOverallAttendance,
  fetchSemwiseAttendance,
  fetchYearlyAttendance,
} from '@/services/attendance';
import { toast } from '@/stores/toast-store';
import { cn } from '@/lib/utils';
import type { CustomProps } from '@/features/engine/types';

function downloadCsv(filename: string, headers: string[], rows: (string | number)[][]) {
  const lines = [
    headers.map((h) => `"${String(h).replace(/"/g, '""')}"`).join(','),
    ...rows.map((r) => r.map((c) => `"${String(c ?? '').replace(/"/g, '""')}"`).join(',')),
  ];
  const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
  toast.success('Exported', `${rows.length} rows downloaded.`);
}

/* ── 1. Yearly Attendance Report ────────────────────────────────────────────── */
export function YearlyAttendanceReportScreen(_props: CustomProps) {
  const { ready, institute_id, syear, term_id } = useLive();
  const { data: lookups } = useAcademicLookups();

  const [scope, setScope] = React.useState<AcademicScopeValue>(EMPTY_ACADEMIC_SCOPE);
  const [subjectId, setSubjectId] = React.useState('');
  const [applied, setApplied] = React.useState<{ standardId: number; divisionId: number; subjectId?: number; seq: number } | null>(null);

  const key = `${institute_id}|${syear}|${term_id ?? ''}`;
  const prev = React.useRef(key);
  React.useEffect(() => {
    if (prev.current !== key) {
      prev.current = key;
      setScope(EMPTY_ACADEMIC_SCOPE);
      setApplied(null);
    }
  }, [key]);

  const subjects = React.useMemo(
    () => subjectsForScope(lookups?.subjects ?? [], lookups?.standards ?? [], scope.gradeId, scope.standardId),
    [lookups, scope.gradeId, scope.standardId],
  );
  React.useEffect(() => {
    if (subjectId && !subjects.some((s) => String(s.id) === subjectId)) setSubjectId('');
  }, [subjects, subjectId]);

  const q = useQuery({
    queryKey: ['live', 'att-yearly', institute_id, syear, applied],
    queryFn: () =>
      fetchYearlyAttendance({
        standard_id: applied!.standardId,
        division_id: applied!.divisionId,
        subject_id: applied!.subjectId,
      }),
    enabled: ready && applied !== null,
    staleTime: 30_000,
  });

  const months = q.data?.months ?? [];
  const rows = applied ? (q.data?.rows ?? []) : [];

  return (
    <div className="space-y-4">
      <Card className="p-4">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!scope.standardId || !scope.divisionId) {
              toast.error('Selection required', 'Please select Section, Semester and Division.');
              return;
            }
            setApplied((p) => ({
              standardId: Number(scope.standardId),
              divisionId: Number(scope.divisionId),
              subjectId: Number(subjectId) || undefined,
              seq: (p?.seq ?? 0) + 1,
            }));
          }}
          className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5"
        >
          <AcademicScopeSelects value={scope} onChange={setScope} lookups={lookups} requireSemesterOption />
          <Field label="Subject (optional)">
            {(a) => (
              <Select
                id={a.id}
                value={subjectId || '__all'}
                onValueChange={(v) => setSubjectId(v === '__all' ? '' : v)}
                options={[
                  { value: '__all', label: 'All Subjects' },
                  ...subjects.map((sub) => ({ value: String(sub.id), label: sub.code ? `${sub.code} - ${sub.name}` : sub.name })),
                ]}
              />
            )}
          </Field>
          <div className="flex items-end gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={rows.length === 0}
              onClick={() =>
                downloadCsv(
                  'yearly-attendance.csv',
                  ['Roll No', 'Enrolment No', 'Student', ...months, 'Present', 'Total', '%'],
                  rows.map((r) => [
                    r.roll_no,
                    r.enrollment_no ?? '',
                    r.name,
                    ...months.map((m) => (r.months[m] ? `${r.months[m]!.p}/${r.months[m]!.t} (${r.months[m]!.pct}%)` : '-')),
                    r.present,
                    r.total,
                    `${r.percentage}%`,
                  ]),
                )
              }
            >
              <Download className="size-3.5" />
              Export CSV
            </Button>
            <Button type="submit" size="sm">
              <Search className="size-3.5" />
              Search
            </Button>
          </div>
        </form>
      </Card>

      {!applied ? (
        <Card className="p-8 text-center text-sm text-text-secondary">
          <Users className="mx-auto mb-2 size-7 text-text-muted" />
          Select Section, Semester and Division, then click <strong>Search</strong> to view Yearly Attendance.
        </Card>
      ) : (
        <Card className="overflow-hidden">
          {q.isLoading ? (
            <div className="space-y-2 p-4">{Array.from({ length: 6 }).map((_, i) => <Skeleton key={i} className="h-10 w-full" />)}</div>
          ) : rows.length === 0 ? (
            <p className="p-8 text-center text-sm text-text-secondary">No students found.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-max border-collapse text-support tabular">
                <thead>
                  <tr className="border-b border-border bg-background text-left">
                    <th className="sticky left-0 z-10 bg-background px-3 py-2 font-semibold text-navy">Student</th>
                    {months.map((m) => <th key={m} className="px-3 py-2 text-center font-semibold text-navy">{m}</th>)}
                    <th className="px-3 py-2 text-center font-semibold text-navy">Present / Total</th>
                    <th className="px-3 py-2 text-right font-semibold text-navy">%</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {rows.map((r) => (
                    <tr key={r.id} className="hover:bg-background/60">
                      <td className="sticky left-0 z-10 bg-surface px-3 py-2 font-medium"><span className="mr-2 text-text-muted">{r.roll_no}</span>{r.name}</td>
                      {months.map((m) => {
                        const cell = r.months[m];
                        return (
                          <td key={m} className="px-3 py-2 text-center">
                            {cell ? `${cell.p}/${cell.t} (${cell.pct}%)` : '-'}
                          </td>
                        );
                      })}
                      <td className="px-3 py-2 text-center">{r.present} / {r.total}</td>
                      <td className={cn('px-3 py-2 text-right font-semibold', r.total > 0 && r.percentage < 75 ? 'text-danger-fg' : 'text-success-fg')}>
                        {r.total > 0 ? `${r.percentage}%` : '-'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      )}
    </div>
  );
}

/* ── 2. All Subject Semesterwise Report ─────────────────────────────────────── */
export function SemwiseAllSubjectReportScreen(_props: CustomProps) {
  const { ready, institute_id, syear, term_id } = useLive();
  const { data: lookups } = useAcademicLookups();

  const [scope, setScope] = React.useState<AcademicScopeValue>(EMPTY_ACADEMIC_SCOPE);
  const [lectureType, setLectureType] = React.useState('');
  const [applied, setApplied] = React.useState<{ standardId: number; divisionId: number; lectureType?: string; seq: number } | null>(null);

  const key = `${institute_id}|${syear}|${term_id ?? ''}`;
  const prev = React.useRef(key);
  React.useEffect(() => {
    if (prev.current !== key) {
      prev.current = key;
      setScope(EMPTY_ACADEMIC_SCOPE);
      setApplied(null);
    }
  }, [key]);

  const q = useQuery({
    queryKey: ['live', 'att-semwise', institute_id, syear, applied],
    queryFn: () =>
      fetchSemwiseAttendance({
        standard_id: applied!.standardId,
        division_id: applied!.divisionId,
        lecture_type: applied!.lectureType,
      }),
    enabled: ready && applied !== null,
    staleTime: 30_000,
  });

  const subjects = q.data?.subjects ?? [];
  const rows = applied ? (q.data?.rows ?? []) : [];

  return (
    <div className="space-y-4">
      <Card className="p-4">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!scope.standardId || !scope.divisionId) {
              toast.error('Selection required', 'Please select Section, Semester and Division.');
              return;
            }
            setApplied((p) => ({
              standardId: Number(scope.standardId),
              divisionId: Number(scope.divisionId),
              lectureType: lectureType || undefined,
              seq: (p?.seq ?? 0) + 1,
            }));
          }}
          className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5"
        >
          <AcademicScopeSelects value={scope} onChange={setScope} lookups={lookups} requireSemesterOption />
          <Field label="Type">
            {(a) => (
              <Select
                id={a.id}
                value={lectureType || '__all'}
                onValueChange={(v) => setLectureType(v === '__all' ? '' : v)}
                options={[
                  { value: '__all', label: 'All Types' },
                  { value: 'Lecture', label: 'Lecture' },
                  { value: 'Lab', label: 'Lab' },
                  { value: 'Tutorial', label: 'Tutorial' },
                ]}
              />
            )}
          </Field>
          <div className="flex items-end gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={rows.length === 0}
              onClick={() =>
                downloadCsv(
                  'all-subject-semesterwise.csv',
                  ['Roll No', 'Enrolment No', 'Student', ...subjects.map((s) => s.code || s.name), 'Overall %'],
                  rows.map((r) => [
                    r.roll_no,
                    r.enrollment_no ?? '',
                    r.name,
                    ...subjects.map((s) => {
                      const st = r.subjects[s.id];
                      return st && st.t > 0 ? `${st.p}/${st.t} (${st.pct}%)` : '-';
                    }),
                    `${r.percentage}%`,
                  ]),
                )
              }
            >
              <Download className="size-3.5" />
              Export CSV
            </Button>
            <Button type="submit" size="sm">
              <Search className="size-3.5" />
              Search
            </Button>
          </div>
        </form>
      </Card>

      {!applied ? (
        <Card className="p-8 text-center text-sm text-text-secondary">
          <Users className="mx-auto mb-2 size-7 text-text-muted" />
          Select Section, Semester and Division, then click <strong>Search</strong> to compare all subjects.
        </Card>
      ) : (
        <Card className="overflow-hidden">
          {q.isLoading ? (
            <div className="space-y-2 p-4">{Array.from({ length: 6 }).map((_, i) => <Skeleton key={i} className="h-10 w-full" />)}</div>
          ) : rows.length === 0 ? (
            <p className="p-8 text-center text-sm text-text-secondary">No students found.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-max border-collapse text-support tabular">
                <thead>
                  <tr className="border-b border-border bg-background text-left">
                    <th className="sticky left-0 z-10 bg-background px-3 py-2 font-semibold text-navy">Student</th>
                    {subjects.map((sub) => (
                      <th key={sub.id} className="px-3 py-2 text-center font-semibold text-navy" title={sub.name}>
                        {sub.code || sub.name}
                      </th>
                    ))}
                    <th className="px-3 py-2 text-right font-semibold text-navy">Overall %</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {rows.map((r) => (
                    <tr key={r.id} className="hover:bg-background/60">
                      <td className="sticky left-0 z-10 bg-surface px-3 py-2 font-medium"><span className="mr-2 text-text-muted">{r.roll_no}</span>{r.name}</td>
                      {subjects.map((sub) => {
                        const st = r.subjects[sub.id];
                        return (
                          <td key={sub.id} className="px-3 py-2 text-center">
                            {st && st.t > 0 ? `${st.p}/${st.t} (${st.pct}%)` : '-'}
                          </td>
                        );
                      })}
                      <td className={cn('px-3 py-2 text-right font-semibold', r.total > 0 && r.percentage < 75 ? 'text-danger-fg' : 'text-success-fg')}>
                        {r.total > 0 ? `${r.percentage}%` : '-'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      )}
    </div>
  );
}

/* ── 3. Subject Month-to-Month Attendance Report ────────────────────────────── */
export function MonthToMonthAttendanceReportScreen(_props: CustomProps) {
  const { ready, institute_id, syear, term_id } = useLive();
  const { data: lookups } = useAcademicLookups();

  const [scope, setScope] = React.useState<AcademicScopeValue>(EMPTY_ACADEMIC_SCOPE);
  const [fromDate, setFromDate] = React.useState(() => `${new Date().toISOString().slice(0, 7)}-01`);
  const [toDate, setToDate] = React.useState(() => new Date().toISOString().slice(0, 10));
  const [lectureType, setLectureType] = React.useState('');
  const [subjectId, setSubjectId] = React.useState('');
  const [teacherId, setTeacherId] = React.useState('');
  const [applied, setApplied] = React.useState<{
    standardId: number;
    divisionId: number;
    fromDate: string;
    toDate: string;
    subjectId?: number;
    lectureType?: string;
    teacherId?: number;
    seq: number;
  } | null>(null);

  const key = `${institute_id}|${syear}|${term_id ?? ''}`;
  const prev = React.useRef(key);
  React.useEffect(() => {
    if (prev.current !== key) {
      prev.current = key;
      setScope(EMPTY_ACADEMIC_SCOPE);
      setApplied(null);
    }
  }, [key]);

  const subjects = React.useMemo(
    () => subjectsForScope(lookups?.subjects ?? [], lookups?.standards ?? [], scope.gradeId, scope.standardId),
    [lookups, scope.gradeId, scope.standardId],
  );
  React.useEffect(() => {
    if (subjectId && !subjects.some((s) => String(s.id) === subjectId)) setSubjectId('');
  }, [subjects, subjectId]);

  const teachers = lookups?.teachers ?? [];

  const q = useQuery({
    queryKey: ['live', 'att-m2m', institute_id, syear, applied],
    queryFn: () =>
      fetchMonthToMonthAttendance({
        standard_id: applied!.standardId,
        division_id: applied!.divisionId,
        from_date: applied!.fromDate,
        to_date: applied!.toDate,
        subject_id: applied!.subjectId,
        lecture_type: applied!.lectureType,
        teacher_id: applied!.teacherId,
      }),
    enabled: ready && applied !== null,
    staleTime: 30_000,
  });

  const months = q.data?.months ?? [];
  const rows = applied ? (q.data?.rows ?? []) : [];

  return (
    <div className="space-y-4">
      <Card className="p-4">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!scope.standardId || !scope.divisionId || !fromDate || !toDate) {
              toast.error('Selection required', 'Please select Section, Semester, Division, From Date and To Date.');
              return;
            }
            setApplied((p) => ({
              standardId: Number(scope.standardId),
              divisionId: Number(scope.divisionId),
              fromDate,
              toDate,
              subjectId: Number(subjectId) || undefined,
              lectureType: lectureType || undefined,
              teacherId: Number(teacherId) || undefined,
              seq: (p?.seq ?? 0) + 1,
            }));
          }}
          className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4"
        >
          <AcademicScopeSelects value={scope} onChange={setScope} lookups={lookups} requireSemesterOption />
          <Field label="Type">
            {(a) => (
              <Select
                id={a.id}
                value={lectureType || '__all'}
                onValueChange={(v) => setLectureType(v === '__all' ? '' : v)}
                options={[
                  { value: '__all', label: 'All Types' },
                  { value: 'Lecture', label: 'Lecture' },
                  { value: 'Lab', label: 'Lab' },
                  { value: 'Tutorial', label: 'Tutorial' },
                ]}
              />
            )}
          </Field>
          <Field label="Subject">
            {(a) => (
              <Select
                id={a.id}
                value={subjectId || '__all'}
                onValueChange={(v) => setSubjectId(v === '__all' ? '' : v)}
                options={[
                  { value: '__all', label: 'All Subjects' },
                  ...subjects.map((sub) => ({ value: String(sub.id), label: sub.code ? `${sub.code} - ${sub.name}` : sub.name })),
                ]}
              />
            )}
          </Field>
          <Field label="Professor (optional)">
            {(a) => (
              <Select
                id={a.id}
                value={teacherId || '__all'}
                onValueChange={(v) => setTeacherId(v === '__all' ? '' : v)}
                options={[
                  { value: '__all', label: 'All Professors' },
                  ...teachers.map((t) => ({ value: String(t.id), label: t.name })),
                ]}
              />
            )}
          </Field>
          <Field label="From Date">
            {(a) => <DatePicker id={a.id} value={fromDate} onValueChange={setFromDate} />}
          </Field>
          <Field label="To Date">
            {(a) => <DatePicker id={a.id} value={toDate} onValueChange={setToDate} />}
          </Field>
          <div className="flex items-end gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={rows.length === 0}
              onClick={() =>
                downloadCsv(
                  'month-to-month-attendance.csv',
                  ['Roll No', 'Enrolment No', 'Student', ...months, 'Present', 'Total', '%'],
                  rows.map((r) => [
                    r.roll_no,
                    r.enrollment_no ?? '',
                    r.name,
                    ...months.map((m) => (r.months[m] ? `${r.months[m]!.p}/${r.months[m]!.t} (${r.months[m]!.pct}%)` : '-')),
                    r.present,
                    r.total,
                    `${r.percentage}%`,
                  ]),
                )
              }
            >
              <Download className="size-3.5" />
              Export CSV
            </Button>
            <Button type="submit" size="sm">
              <Search className="size-3.5" />
              Search
            </Button>
          </div>
        </form>
      </Card>

      {!applied ? (
        <Card className="p-8 text-center text-sm text-text-secondary">
          <Users className="mx-auto mb-2 size-7 text-text-muted" />
          Select filters and date range, then click <strong>Search</strong> to view Month-to-Month Attendance.
        </Card>
      ) : (
        <Card className="overflow-hidden">
          {q.isLoading ? (
            <div className="space-y-2 p-4">{Array.from({ length: 6 }).map((_, i) => <Skeleton key={i} className="h-10 w-full" />)}</div>
          ) : rows.length === 0 ? (
            <p className="p-8 text-center text-sm text-text-secondary">No students found.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-max border-collapse text-support tabular">
                <thead>
                  <tr className="border-b border-border bg-background text-left">
                    <th className="sticky left-0 z-10 bg-background px-3 py-2 font-semibold text-navy">Student</th>
                    {months.map((m) => <th key={m} className="px-3 py-2 text-center font-semibold text-navy">{m}</th>)}
                    <th className="px-3 py-2 text-center font-semibold text-navy">Present / Total</th>
                    <th className="px-3 py-2 text-right font-semibold text-navy">%</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {rows.map((r) => (
                    <tr key={r.id} className="hover:bg-background/60">
                      <td className="sticky left-0 z-10 bg-surface px-3 py-2 font-medium"><span className="mr-2 text-text-muted">{r.roll_no}</span>{r.name}</td>
                      {months.map((m) => {
                        const cell = r.months[m];
                        return (
                          <td key={m} className="px-3 py-2 text-center">
                            {cell ? `${cell.p}/${cell.t} (${cell.pct}%)` : '-'}
                          </td>
                        );
                      })}
                      <td className="px-3 py-2 text-center">{r.present} / {r.total}</td>
                      <td className={cn('px-3 py-2 text-right font-semibold', r.total > 0 && r.percentage < 75 ? 'text-danger-fg' : 'text-success-fg')}>
                        {r.total > 0 ? `${r.percentage}%` : '-'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      )}
    </div>
  );
}

/* ── 4. Overall Attendance Report ───────────────────────────────────────────── */
export function OverallAttendanceReportScreen(_props: CustomProps) {
  const { ready, institute_id, syear, term_id } = useLive();
  const { data: lookups } = useAcademicLookups();

  const [scope, setScope] = React.useState<AcademicScopeValue>(EMPTY_ACADEMIC_SCOPE);
  const [fromDate, setFromDate] = React.useState('');
  const [toDate, setToDate] = React.useState('');
  const [applied, setApplied] = React.useState<{
    standardId: number;
    divisionId: number;
    fromDate?: string;
    toDate?: string;
    seq: number;
  } | null>(null);

  const key = `${institute_id}|${syear}|${term_id ?? ''}`;
  const prev = React.useRef(key);
  React.useEffect(() => {
    if (prev.current !== key) {
      prev.current = key;
      setScope(EMPTY_ACADEMIC_SCOPE);
      setApplied(null);
    }
  }, [key]);

  const q = useQuery({
    queryKey: ['live', 'att-overall', institute_id, syear, applied],
    queryFn: () =>
      fetchOverallAttendance({
        standard_id: applied!.standardId,
        division_id: applied!.divisionId,
        from_date: applied!.fromDate,
        to_date: applied!.toDate,
      }),
    enabled: ready && applied !== null,
    staleTime: 30_000,
  });

  const rows = applied ? (q.data?.rows ?? []) : [];

  return (
    <div className="space-y-4">
      <Card className="p-4">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!scope.standardId || !scope.divisionId) {
              toast.error('Selection required', 'Please select Section, Semester and Division.');
              return;
            }
            setApplied((p) => ({
              standardId: Number(scope.standardId),
              divisionId: Number(scope.divisionId),
              fromDate: fromDate || undefined,
              toDate: toDate || undefined,
              seq: (p?.seq ?? 0) + 1,
            }));
          }}
          className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-6"
        >
          <AcademicScopeSelects value={scope} onChange={setScope} lookups={lookups} requireSemesterOption />
          <Field label="From Date (optional)">
            {(a) => <DatePicker id={a.id} value={fromDate} onValueChange={setFromDate} />}
          </Field>
          <Field label="To Date (optional)">
            {(a) => <DatePicker id={a.id} value={toDate} onValueChange={setToDate} />}
          </Field>
          <div className="flex items-end gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={rows.length === 0}
              onClick={() =>
                downloadCsv(
                  'overall-attendance.csv',
                  ['Roll No', 'Enrolment No', 'Student', 'Present', 'Absent', 'Late', 'Total', 'Overall %', 'Status'],
                  rows.map((r) => [
                    r.roll_no,
                    r.enrollment_no ?? '',
                    r.name,
                    r.present,
                    r.absent,
                    r.late,
                    r.total,
                    `${r.percentage}%`,
                    r.total === 0 ? 'No Data' : r.percentage >= 75 ? 'Eligible' : 'Shortage (<75%)',
                  ]),
                )
              }
            >
              <Download className="size-3.5" />
              Export CSV
            </Button>
            <Button type="submit" size="sm">
              <Search className="size-3.5" />
              Search
            </Button>
          </div>
        </form>
      </Card>

      {!applied ? (
        <Card className="p-8 text-center text-sm text-text-secondary">
          <Users className="mx-auto mb-2 size-7 text-text-muted" />
          Select Section, Semester and Division, then click <strong>Search</strong> to view Overall Attendance.
        </Card>
      ) : (
        <Card className="overflow-hidden">
          {q.isLoading ? (
            <div className="space-y-2 p-4">{Array.from({ length: 6 }).map((_, i) => <Skeleton key={i} className="h-10 w-full" />)}</div>
          ) : rows.length === 0 ? (
            <p className="p-8 text-center text-sm text-text-secondary">No students found.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[700px] border-collapse text-left text-sm tabular">
                <thead>
                  <tr className="border-b border-border bg-background text-support font-semibold text-text-secondary">
                    <th className="px-4 py-2.5">Roll No</th>
                    <th className="px-4 py-2.5">Enrolment No</th>
                    <th className="px-4 py-2.5">Student</th>
                    <th className="px-4 py-2.5 text-center">Present</th>
                    <th className="px-4 py-2.5 text-center">Absent</th>
                    <th className="px-4 py-2.5 text-center">Late</th>
                    <th className="px-4 py-2.5 text-center">Total</th>
                    <th className="px-4 py-2.5 text-right">Overall %</th>
                    <th className="px-4 py-2.5 text-right">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {rows.map((r) => (
                    <tr key={r.id} className="hover:bg-background/60">
                      <td className="px-4 py-2.5 text-text-secondary">{r.roll_no}</td>
                      <td className="px-4 py-2.5 font-medium text-navy">{r.enrollment_no || '-'}</td>
                      <td className="px-4 py-2.5 font-medium">{r.name}</td>
                      <td className="px-4 py-2.5 text-center text-success-fg">{r.present}</td>
                      <td className="px-4 py-2.5 text-center text-danger-fg">{r.absent}</td>
                      <td className="px-4 py-2.5 text-center text-warning-fg">{r.late}</td>
                      <td className="px-4 py-2.5 text-center">{r.total}</td>
                      <td className={cn('px-4 py-2.5 text-right font-semibold', r.total > 0 && r.percentage < 75 ? 'text-danger-fg' : 'text-success-fg')}>
                        {r.total > 0 ? `${r.percentage}%` : '-'}
                      </td>
                      <td className="px-4 py-2.5 text-right">
                        {r.total === 0 ? (
                          <Badge variant="neutral">No Data</Badge>
                        ) : r.percentage >= 75 ? (
                          <Badge variant="success">Eligible</Badge>
                        ) : (
                          <Badge variant="danger">Shortage</Badge>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      )}
    </div>
  );
}
