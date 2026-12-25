'use client';
import * as React from 'react';
import { useQuery } from '@tanstack/react-query';
import { Download, Search } from 'lucide-react';
import { AcademicScopeSelects, EMPTY_ACADEMIC_SCOPE } from '@/components/filters/academic-scope-selects';
import { Alert } from '@/components/ui/alert';
import { StatusBadge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { EmptyState, ErrorState } from '@/components/ui/states';
import { useLive } from '@/hooks/use-live';
import { fmtDate, fmtInt, fmtMoney } from '@/lib/mock/gen';
import { cn } from '@/lib/utils';
import { fetchReport, fetchReportMeta, type ReportColumn, type ReportMeta, type ReportRow } from '@/services/reports';

const ALL = 'all';
const ALL_LABEL = 'All';
const Loading = () => <div className="space-y-2 p-4">{Array.from({ length: 5 }).map((_, i) => <Skeleton key={i} className="h-10 w-full" />)}</div>;

/** "2026-12-02T18:20:15" -> "02 Dec 2026, 18:20" */
const fmtDateTime = (iso: string) => `${fmtDate(iso.slice(0, 10))}, ${iso.slice(11, 16)}`;

function cellText(c: ReportColumn, v: ReportRow[string]): string {
  if (v === null || v === undefined || v === '') return '';
  switch (c.type) {
    case 'date': return fmtDate(String(v));
    case 'datetime': return fmtDateTime(String(v));
    case 'money': return fmtMoney(Number(v));
    case 'int': return fmtInt(Number(v));
    default: return String(v);
  }
}

function downloadCsv(title: string, columns: ReportColumn[], rows: ReportRow[]) {
  const esc = (s: string) => `"${s.replace(/"/g, '""')}"`;
  const lines = [columns.map((c) => esc(c.label)).join(','), ...rows.map((r) => columns.map((c) => esc(cellText(c, r[c.key]))).join(','))];
  const blob = new Blob([`\uFEFF${lines.join('\r\n')}`], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}

/** One screen for every read-only report: the server says which filters and columns the report has. */
export function ReportScreen({ reportKey }: { reportKey: string }) {
  const { ready } = useLive();
  const meta = useQuery({ queryKey: ['live', 'report-meta', reportKey], queryFn: () => fetchReportMeta(reportKey), enabled: ready });
  return meta.isError ? (
    <Card><ErrorState description={(meta.error as Error).message} onRetry={() => meta.refetch()} /></Card>
  ) : !ready || !meta.data ? (
    <Card><Loading /></Card>
  ) : <ReportBody key={reportKey} meta={meta.data} />;
}

function ReportBody({ meta }: { meta: ReportMeta }) {
  const { ready } = useLive();
  const initial = React.useMemo(() => Object.fromEntries(meta.filters.map((f) => [f.name, f.default ?? (f.type === 'select' ? ALL : '')])), [meta]);
  const [f, setF] = React.useState<Record<string, string>>(initial);
  const [applied, setApplied] = React.useState<Record<string, string>>(initial);
  const [scope, setScope] = React.useState(EMPTY_ACADEMIC_SCOPE);
  const clean = (v: Record<string, string>) => Object.fromEntries(Object.entries(v).filter(([, x]) => x !== '' && x !== ALL).map(([k, x]) => [k, x.trim()]));
  const report = useQuery({ queryKey: ['live', 'report', meta.key, applied], queryFn: () => fetchReport(meta.key, clean(applied)), enabled: ready });
  const rows = report.data?.data ?? [];
  const dateOrder = meta.filters.some((x) => x.name === 'from') && meta.filters.some((x) => x.name === 'to') && !!f.from && !!f.to && f.from > f.to;

  return (
    <div className="space-y-4">
      {meta.description && <p className="text-sm text-text-secondary">{meta.description}</p>}
      {meta.filters.length > 0 && (
        <Card className="p-4">
          <form onSubmit={(e) => { e.preventDefault(); if (!dateOrder) setApplied(f); }} className="grid items-end gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {meta.filters.map((x) => x.name === 'standard' ? (
              <AcademicScopeSelects key={x.name} value={scope} showDivision={!!x.division} allLabels={{ grade: ALL_LABEL, standard: ALL_LABEL, division: ALL_LABEL }}
                onChange={(next) => { setScope(next); setF((s) => ({ ...s, section: next.gradeId, standard: next.standardId, division: next.divisionId })); }} />
            ) : (
              <Field key={x.name} label={x.label} error={x.name === 'to' && dateOrder ? 'To date must not be before From date' : undefined}>
                {(a) => x.type === 'select' ? (
                  <Select {...a} value={f[x.name]} onValueChange={(v) => setF((s) => ({ ...s, [x.name]: v }))} options={[{ value: ALL, label: 'All' }, ...(x.options ?? [])]} />
                ) : x.type === 'date' ? (
                  <Input {...a} type="date" value={f[x.name]} onChange={(e) => setF((s) => ({ ...s, [x.name]: e.target.value }))} />
                ) : (
                  <Input {...a} leading={<Search aria-hidden />} value={f[x.name]} onChange={(e) => setF((s) => ({ ...s, [x.name]: e.target.value }))} placeholder={x.placeholder ?? ''} />
                )}
              </Field>
            ))}
            <Button type="submit" disabled={dateOrder}><Search className="size-3.5" />Show report</Button>
          </form>
        </Card>
      )}
      {report.data?.meta.truncated && <Alert variant="warning" title={`Showing the first ${fmtInt(report.data.meta.max)} rows`}>Narrow the filters to see the rest.</Alert>}
      <Card className="overflow-hidden">
        {!ready || report.isLoading ? <Loading /> : report.isError ? (
          <ErrorState description={(report.error as Error).message} onRetry={() => report.refetch()} />
        ) : rows.length === 0 ? (
          <EmptyState title="No records" description="Nothing matches these filters for this academic year." />
        ) : (
          <>
            <div className="flex items-center justify-between gap-3 border-b border-border px-4 py-2.5">
              <p className="text-sm text-text-secondary">{fmtInt(rows.length)} record{rows.length === 1 ? '' : 's'}</p>
              <Button type="button" variant="outline" size="sm" onClick={() => downloadCsv(meta.title, meta.columns, rows)}><Download className="size-3.5" />Download CSV</Button>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm tabular" style={{ minWidth: `${Math.max(40, meta.columns.length * 9)}rem` }}>
                <thead className="border-b border-border bg-background text-support font-semibold text-text-secondary">
                  <tr>{meta.columns.map((c) => <th key={c.key} scope="col" className={cn('px-4 py-2.5', (c.type === 'money' || c.type === 'int') && 'text-right')}>{c.label}</th>)}</tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {rows.map((r, i) => (
                    <tr key={i} className="hover:bg-background/60">
                      {meta.columns.map((c, ci) => {
                        const v = r[c.key];
                        const text = cellText(c, v);
                        return (
                          <td key={c.key} className={cn('px-4 py-2.5', ci === 0 && 'font-medium text-navy', (c.type === 'money' || c.type === 'int') && 'text-right', c.type !== 'badge' && 'max-w-[22rem]')}>
                            {!text ? <span className="text-text-secondary">-</span> : c.type === 'badge' ? <StatusBadge status={text} /> : <span className="line-clamp-2 break-words" title={text.length > 60 ? text : undefined}>{text}</span>}
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </Card>
    </div>
  );
}
