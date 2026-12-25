'use client';
import * as React from 'react';
import { useQuery } from '@tanstack/react-query';
import { Search } from 'lucide-react';
import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { EmptyState, ErrorState } from '@/components/ui/states';
import { useLive } from '@/hooks/use-live';
import { fmtDate, fmtInt } from '@/lib/mock/gen';
import { cn } from '@/lib/utils';
import { fetchCatalogueReport, fetchCirculationReport, fetchLibraryLookups } from '@/services/library';

const ALL = 'all';
const Loading = () => <div className="space-y-2 p-4">{Array.from({ length: 5 }).map((_, i) => <Skeleton key={i} className="h-10 w-full" />)}</div>;
const opts = (l: string[] | undefined, all: string) => [{ value: ALL, label: all }, ...(l ?? []).map((v) => ({ value: v, label: v }))];

export function ReportsTab() {
  const [tab, setTab] = React.useState<'circulation' | 'catalogue'>('circulation');
  return (
    <div className="space-y-4">
      <div role="tablist" aria-label="Library reports" className="inline-flex rounded-control border border-border bg-surface p-1">
        {([['circulation', 'Issue and overdue'], ['catalogue', 'Catalogue (by copy)']] as const).map(([k, label]) => (
          <button key={k} role="tab" aria-selected={tab === k} type="button" onClick={() => setTab(k)}
            className={cn('rounded-control px-4 py-1.5 text-sm font-medium transition-colors', tab === k ? 'bg-primary-soft text-primary' : 'text-text-secondary hover:text-foreground')}>{label}</button>
        ))}
      </div>
      {tab === 'circulation' ? <CirculationReport /> : <CatalogueReport />}
    </div>
  );
}

function CirculationReport() {
  const { ready } = useLive();
  const lookups = useQuery({ queryKey: ['live', 'library-lookups'], queryFn: fetchLibraryLookups, enabled: ready });
  const [f, setF] = React.useState({ type: 'overdue', from: '', to: '', standard: ALL, division: ALL, q: '' });
  const [applied, setApplied] = React.useState(f);
  const [formError, setFormError] = React.useState('');
  const report = useQuery({
    queryKey: ['live', 'library-report', 'circulation', applied],
    queryFn: () => fetchCirculationReport({
      type: applied.type, from: applied.from || undefined, to: applied.to || undefined, q: applied.q.trim() || undefined,
      standard_id: applied.standard === ALL ? undefined : applied.standard, division_id: applied.division === ALL ? undefined : applied.division,
    }),
    enabled: ready,
  });
  const rows = report.data?.data ?? [];
  const set = (k: keyof typeof f) => (v: string) => setF((s) => ({ ...s, [k]: v }));

  const run = (e: React.FormEvent) => {
    e.preventDefault();
    if (f.from && f.to && f.to < f.from) { setFormError('The end date cannot be before the start date.'); return; }
    setFormError('');
    setApplied(f);
  };

  return (
    <>
      <Card className="p-4">
        <form onSubmit={run} className="grid items-end gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <Field label="Report">{(a) => <Select {...a} value={f.type} onValueChange={set('type')} options={[{ value: 'overdue', label: 'Overdue books' }, { value: 'issued', label: 'Books on loan' }, { value: 'returned', label: 'Returned books' }]} />}</Field>
          <Field label={f.type === 'overdue' ? 'Due from' : f.type === 'returned' ? 'Returned from' : 'Issued from'}>{(a) => <Input {...a} type="date" value={f.from} onChange={(e) => setF((s) => ({ ...s, from: e.target.value }))} />}</Field>
          <Field label="To" error={formError}>{(a) => <Input {...a} type="date" value={f.to} onChange={(e) => setF((s) => ({ ...s, to: e.target.value }))} />}</Field>
          <Field label="Search">{(a) => <Input {...a} leading={<Search aria-hidden />} value={f.q} onChange={(e) => setF((s) => ({ ...s, q: e.target.value }))} placeholder="Name, enrolment no. or mobile" />}</Field>
          <Field label="Semester">{(a) => <Select {...a} value={f.standard} onValueChange={set('standard')} options={[{ value: ALL, label: 'Any semester' }, ...(lookups.data?.standards ?? []).map((s) => ({ value: String(s.id), label: s.name }))]} />}</Field>
          <Field label="Division">{(a) => <Select {...a} value={f.division} onValueChange={set('division')} options={[{ value: ALL, label: 'All divisions' }, ...(lookups.data?.divisions ?? []).map((d) => ({ value: String(d.id), label: d.name }))]} />}</Field>
          <Button type="submit"><Search className="size-3.5" />Show report</Button>
        </form>
      </Card>
      {report.data?.meta.truncated && <Alert variant="warning" title="Showing the first 3,000 rows">Narrow the report by dates or semester to see the rest.</Alert>}
      <Card className="overflow-hidden">
        {!ready || report.isLoading ? <Loading /> : report.isError ? (
          <ErrorState description={(report.error as Error).message} onRetry={() => report.refetch()} />
        ) : rows.length === 0 ? (
          <EmptyState title="Nothing to show" description="No loans match this report for the filters chosen." />
        ) : (
          <>
            <p className="border-b border-border px-4 py-2.5 text-sm text-text-secondary">{fmtInt(rows.length)} loan{rows.length === 1 ? '' : 's'}</p>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[56rem] text-left text-sm tabular">
                <thead className="border-b border-border bg-background text-support font-semibold text-text-secondary">
                  <tr><th className="px-4 py-2.5">Student</th><th className="px-4 py-2.5">Class</th><th className="px-4 py-2.5">Book</th><th className="px-4 py-2.5">Copy</th><th className="px-4 py-2.5">Issued</th><th className="px-4 py-2.5">Due</th><th className="px-4 py-2.5">{applied.type === 'returned' ? 'Returned' : 'Status'}</th></tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {rows.map((r) => (
                    <tr key={r.id} className="hover:bg-background/60">
                      <td className="px-4 py-2.5"><p className="font-medium text-navy">{r.name}</p><p className="text-support text-text-secondary">{[r.enrollment_no, r.mobile].filter(Boolean).join(' · ')}</p></td>
                      <td className="px-4 py-2.5">{r.class || '-'}</td><td className="px-4 py-2.5">{r.title}</td><td className="px-4 py-2.5">{r.item_code ?? '-'}</td>
                      <td className="px-4 py-2.5">{fmtDate(r.issued_date)}</td><td className="px-4 py-2.5">{fmtDate(r.due_date)}</td>
                      <td className="px-4 py-2.5">{r.return_date ? fmtDate(r.return_date) : r.days_overdue > 0 ? <Badge variant="danger">{r.days_overdue} day{r.days_overdue === 1 ? '' : 's'} overdue</Badge> : <Badge variant="info">On loan</Badge>}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </Card>
    </>
  );
}

function CatalogueReport() {
  const { ready } = useLive();
  const lookups = useQuery({ queryKey: ['live', 'library-lookups'], queryFn: fetchLibraryLookups, enabled: ready });
  const [f, setF] = React.useState({ material: ALL, author: ALL, publisher: ALL, language: ALL, subject: ALL, status: ALL });
  const [applied, setApplied] = React.useState(f);
  const report = useQuery({
    queryKey: ['live', 'library-report', 'catalogue', applied],
    queryFn: () => fetchCatalogueReport(Object.fromEntries(Object.entries(applied).map(([k, v]) => [k, v === ALL ? undefined : v]))),
    enabled: ready,
  });
  const rows = report.data?.data ?? [];
  const L = lookups.data;
  const set = (k: keyof typeof f) => (v: string) => setF((s) => ({ ...s, [k]: v }));

  return (
    <>
      <Card className="p-4">
        <form onSubmit={(e) => { e.preventDefault(); setApplied(f); }} className="grid items-end gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <Field label="Type">{(a) => <Select {...a} value={f.material} onValueChange={set('material')} options={opts(L?.materials, 'All types')} />}</Field>
          <Field label="Author">{(a) => <Select {...a} value={f.author} onValueChange={set('author')} options={opts(L?.authors, 'All authors')} />}</Field>
          <Field label="Publisher">{(a) => <Select {...a} value={f.publisher} onValueChange={set('publisher')} options={opts(L?.publishers, 'All publishers')} />}</Field>
          <Field label="Language">{(a) => <Select {...a} value={f.language} onValueChange={set('language')} options={opts(L?.languages, 'All languages')} />}</Field>
          <Field label="Subject">{(a) => <Select {...a} value={f.subject} onValueChange={set('subject')} options={opts(L?.subjects, 'All subjects')} />}</Field>
          <Field label="Status">{(a) => <Select {...a} value={f.status} onValueChange={set('status')} options={[{ value: ALL, label: 'All copies' }, { value: 'available', label: 'Available' }, { value: 'issued', label: 'On loan' }]} />}</Field>
          <Button type="submit"><Search className="size-3.5" />Show report</Button>
        </form>
      </Card>
      {report.data?.meta.truncated && <Alert variant="warning" title="Showing the first 3,000 copies">Narrow the report to see the rest.</Alert>}
      <Card className="overflow-hidden">
        {!ready || report.isLoading ? <Loading /> : report.isError ? (
          <ErrorState description={(report.error as Error).message} onRetry={() => report.refetch()} />
        ) : rows.length === 0 ? (
          <EmptyState title="No copies" description="No copy matches these filters." />
        ) : (
          <>
            <p className="border-b border-border px-4 py-2.5 text-sm text-text-secondary">{fmtInt(rows.length)} cop{rows.length === 1 ? 'y' : 'ies'}</p>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[56rem] text-left text-sm tabular">
                <thead className="border-b border-border bg-background text-support font-semibold text-text-secondary">
                  <tr><th className="px-4 py-2.5">Copy</th><th className="px-4 py-2.5">Book</th><th className="px-4 py-2.5">Type</th><th className="px-4 py-2.5">Subject</th><th className="px-4 py-2.5">Call no.</th><th className="px-4 py-2.5">Status</th></tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {rows.map((r) => (
                    <tr key={r.id} className="hover:bg-background/60">
                      <td className="px-4 py-2.5 font-medium text-navy">{r.item_code}</td>
                      <td className="px-4 py-2.5"><p>{r.title}</p><p className="text-support text-text-secondary">{[r.author_name, r.publisher_name, r.isbn_issn].filter(Boolean).join(' · ')}</p></td>
                      <td className="px-4 py-2.5">{r.material_resource_type ?? '-'}</td><td className="px-4 py-2.5">{r.subject ?? '-'}</td><td className="px-4 py-2.5">{r.call_number ?? '-'}</td>
                      <td className="px-4 py-2.5">{r.due_date ? <Badge variant="info">On loan, due {fmtDate(r.due_date)}</Badge> : <Badge variant="success">Available</Badge>}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </Card>
    </>
  );
}
