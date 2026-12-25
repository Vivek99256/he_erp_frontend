'use client';
import * as React from 'react';
import { useQuery } from '@tanstack/react-query';
import type { ColumnDef } from '@tanstack/react-table';
import { RefreshCw } from 'lucide-react';
import { AcademicScopeSelects, EMPTY_ACADEMIC_SCOPE } from '@/components/filters/academic-scope-selects';
import { EnterpriseDataTable } from '@/components/tables/enterprise-data-table';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { StatusBadge } from '@/components/ui/badge';
import { useLive } from '@/hooks/use-live';
import { fmtDate, fmtInt } from '@/lib/mock/gen';
import { fetchLessonPlans, type LessonPlanRow } from '@/services/lms';
import { NONE, SCOPE_LABELS } from '../common';

/** LMS + PAL > Curriculum Planning > Teacher diary: every planned lesson against what was actually taught. */

const stateOf = (r: LessonPlanRow) => (r.status === 'YES' ? 'Taught' : r.status === 'NO' ? 'Not taught' : 'Pending');
const day = (v: string | null) => (v ? fmtDate(v) : '-');

export function TeacherDiaryScreen() {
  const { ready, institute_id, syear, term_id } = useLive();
  const [scope, setScope] = React.useState(EMPTY_ACADEMIC_SCOPE);
  const [from, setFrom] = React.useState('');
  const [to, setTo] = React.useState('');
  const [status, setStatus] = React.useState(NONE);
  React.useEffect(() => { setScope(EMPTY_ACADEMIC_SCOPE); }, [institute_id, syear, term_id]);

  const params = { from: from || undefined, to: to || undefined, standard_id: scope.standardId || undefined, division_id: scope.divisionId || undefined };
  const q = useQuery({ queryKey: ['live', 'lms-lesson-plans', 'diary', institute_id, syear, term_id, params], queryFn: () => fetchLessonPlans(params), enabled: ready });
  const all = React.useMemo(() => q.data ?? [], [q.data]);
  const rows = React.useMemo(() => (status === NONE ? all : all.filter((r) => stateOf(r) === status)), [all, status]);
  const taught = all.filter((r) => r.status === 'YES').length;
  const missed = all.filter((r) => r.status === 'NO').length;

  const columns = React.useMemo<ColumnDef<LessonPlanRow, unknown>[]>(() => [
    { id: 'title', header: 'Title', accessorFn: (r) => r.title, cell: ({ row }) => <span className="font-medium text-navy">{row.original.title}</span> },
    { id: 'description', header: 'Description', accessorFn: (r) => r.description ?? '-' },
    { id: 'semester', header: 'Semester', accessorFn: (r) => r.standard },
    { id: 'division', header: 'Division', accessorFn: (r) => r.division ?? '-' },
    { id: 'subject', header: 'Subject', accessorFn: (r) => r.subject ?? '-' },
    { id: 'teacher', header: 'Teacher', accessorFn: (r) => r.teacher ?? '-' },
    { id: 'planned', header: 'Planned date', accessorFn: (r) => r.school_date ?? '', cell: ({ row }) => day(row.original.school_date) },
    { id: 'status', header: 'Status', accessorFn: stateOf, cell: ({ row }) => <StatusBadge status={stateOf(row.original)} /> },
    { id: 'reason', header: 'Reason', accessorFn: (r) => r.reason || '-' },
    { id: 'taught', header: 'Date taught', accessorFn: (r) => (r.status === 'YES' ? r.done_on ?? '' : ''), cell: ({ row }) => (row.original.status === 'YES' ? day(row.original.done_on) : '-') },
  ], []);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-text-secondary">Lesson-planning diary across your classes, with planned against taught.</p>
        <Button variant="outline" size="sm" onClick={() => q.refetch()} loading={q.isFetching}><RefreshCw aria-hidden />Refresh</Button>
      </div>
      <Card className="p-4">
        <div className="grid items-end gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <AcademicScopeSelects value={scope} onChange={setScope} allLabels={{ ...SCOPE_LABELS, standard: 'All semesters' }} />
          <Field label="From">{(a) => <Input {...a} type="date" value={from} onChange={(e) => setFrom(e.target.value)} />}</Field>
          <Field label="To">{(a) => <Input {...a} type="date" min={from || undefined} value={to} onChange={(e) => setTo(e.target.value)} />}</Field>
          <Field label="Status">{(a) => <Select {...a} value={status} onValueChange={setStatus} options={[{ value: NONE, label: 'All' }, { value: 'Taught', label: 'Taught' }, { value: 'Not taught', label: 'Not taught' }, { value: 'Pending', label: 'Pending' }]} />}</Field>
        </div>
        {q.data && <p className="mt-3 text-support text-text-secondary" aria-live="polite">{fmtInt(all.length)} planned · {fmtInt(taught)} taught · {fmtInt(missed)} not taught · {fmtInt(all.length - taught - missed)} pending</p>}
      </Card>
      <EnterpriseDataTable<LessonPlanRow>
        columns={columns} data={rows} getRowId={(r) => String(r.id)} loading={!ready || q.isLoading} error={q.error ? (q.error as Error).message : null} onRetry={() => q.refetch()}
        searchPlaceholder="Search diary..." exportName="teacher-diary" pageSizes={[25, 50, 100]} emptyTitle="No lesson-plan entries found" emptyDescription="Lesson plans created by teachers appear here."
      />
    </div>
  );
}
