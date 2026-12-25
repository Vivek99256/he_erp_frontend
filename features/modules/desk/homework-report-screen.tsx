'use client';
import * as React from 'react';
import type { ColumnDef } from '@tanstack/react-table';
import { useQuery } from '@tanstack/react-query';
import { Download, FileSearch, Search } from 'lucide-react';
import { AcademicScopeSelects } from '@/components/filters/academic-scope-selects';
import { EnterpriseDataTable } from '@/components/tables/enterprise-data-table';
import { StatusBadge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Field } from '@/components/ui/field';
import { DatePicker } from '@/components/ui/pickers';
import { Select } from '@/components/ui/select';
import { EmptyState } from '@/components/ui/states';
import { ALL, day } from '@/features/finance/deposit/common';
import { useLive } from '@/hooks/use-live';
import { useScopeFilter } from '@/hooks/use-scope-filter';
import { fetchHomeworkFile, fetchHomeworkLookups, fetchHomeworkReport, type HomeworkRow } from '@/services/desk';
import { toast } from '@/stores/toast-store';

const STATUS = [{ value: ALL, label: 'All' }, { value: 'Y', label: 'Submitted' }, { value: 'N', label: 'Not submitted' }];

async function openFile(id: number) {
  try {
    const f = await fetchHomeworkFile(id);
    const url = URL.createObjectURL(new Blob([Uint8Array.from(atob(f.content), (c) => c.charCodeAt(0))], { type: f.mime }));
    const a = document.createElement('a');
    a.href = url;
    a.download = f.name;
    a.click();
    URL.revokeObjectURL(url);
  } catch (err) {
    toast.error('Not downloaded', (err as Error).message);
  }
}

const columns: ColumnDef<HomeworkRow>[] = [
  { accessorKey: 'enrollment_no', header: 'Enrolment no.' },
  { accessorKey: 'student_name', header: 'Student' },
  { accessorKey: 'std_div', header: 'Semester - Division' },
  { accessorKey: 'mobile', header: 'Mobile' },
  { accessorKey: 'homework_date', header: 'Homework date', cell: ({ row }) => day(row.original.homework_date) },
  { accessorKey: 'title', header: 'Title' },
  { accessorKey: 'description', header: 'Description', cell: ({ row }) => <span className="block max-w-xs whitespace-pre-wrap">{row.original.description}</span> },
  { accessorKey: 'submitted', header: 'Status', cell: ({ row }) => <StatusBadge status={row.original.submitted ? 'Submitted' : 'Pending'} /> },
  { accessorKey: 'submission_date', header: 'Submission date', cell: ({ row }) => day(row.original.submission_date) },
  { accessorKey: 'submission_remarks', header: 'Remark' },
  { accessorKey: 'taken_by', header: 'Taken by' },
];

export function HomeworkReportScreen() {
  const { ready, institute_id, syear, term_id } = useLive();
  const lookups = useQuery({ queryKey: ['live', 'desk-homework-lookups', institute_id], queryFn: fetchHomeworkLookups, enabled: ready, staleTime: 60_000 });
  const [from, setFrom] = React.useState('');
  const [to, setTo] = React.useState('');
  const [subject, setSubject] = React.useState(ALL);
  const [status, setStatus] = React.useState(ALL);
  const [std, setStd] = React.useState('');
  const [div, setDiv] = React.useState('');
  const scope = useScopeFilter(std, div, (s, d) => { setStd(s); setDiv(d); });
  const [applied, setApplied] = React.useState<Record<string, string> | null>(null);
  React.useEffect(() => { setApplied(null); setSubject(ALL); }, [institute_id, syear, term_id]);
  const q = useQuery({ queryKey: ['live', 'desk-homework', institute_id, syear, term_id, applied], queryFn: () => fetchHomeworkReport(applied ?? {}), enabled: ready && !!applied, retry: false });

  const show = (e: React.FormEvent) => {
    e.preventDefault();
    if (!from || !to) { toast.error('Choose both dates', 'The report lists homework by submission date.'); return; }
    setApplied({
      from_date: from, to_date: to, grade_id: scope.value.gradeId, standard_id: std, division_id: div,
      subject_id: subject === ALL ? '' : subject, status: status === ALL ? '' : status,
    });
  };

  const subjects = [{ value: ALL, label: 'All subjects' }, ...(lookups.data?.subjects ?? []).map((s) => ({ value: String(s.id), label: s.name }))];

  return (
    <div className="space-y-4">
      <form onSubmit={show} className="grid items-end gap-3 rounded-card border border-border bg-surface p-4 sm:grid-cols-2 lg:grid-cols-4">
        <AcademicScopeSelects {...scope} allLabels={{ grade: 'All sections', standard: 'All semesters', division: 'All divisions' }} />
        <Field label="Subject">{(a) => <Select {...a} value={subject} onValueChange={setSubject} options={subjects} />}</Field>
        <Field label="Submitted from" required>{(a) => <DatePicker {...a} value={from} onValueChange={setFrom} />}</Field>
        <Field label="Submitted to" required>{(a) => <DatePicker {...a} value={to} onValueChange={setTo} min={from || undefined} />}</Field>
        <Field label="Status">{(a) => <Select {...a} value={status} onValueChange={setStatus} options={STATUS} />}</Field>
        <div><Button type="submit"><Search />Show</Button></div>
      </form>
      {!applied ? (
        <div className="rounded-card border border-border bg-surface">
          <EmptyState icon={<FileSearch className="size-11" strokeWidth={1.5} />} title="Choose the dates" description="Pick a submission period, and a class or subject if you like, then press Show." />
        </div>
      ) : (
        <EnterpriseDataTable<HomeworkRow>
          columns={columns}
          data={q.data ?? []}
          getRowId={(r) => String(r.id)}
          loading={q.isLoading}
          error={q.error ? (q.error as Error).message : null}
          onRetry={() => q.refetch()}
          rowActions={[{ label: 'Download homework file', icon: <Download />, onClick: (row) => { if (row.has_file) void openFile(row.id); else toast.info('No file', 'This homework was set without a file.'); } }]}
          exportName="Homework submission report"
          emptyTitle="No homework found"
          emptyDescription="Nothing matches the class, subject and dates chosen."
        />
      )}
    </div>
  );
}
