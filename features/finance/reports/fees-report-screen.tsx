'use client';
import * as React from 'react';
import { useQuery } from '@tanstack/react-query';
import { Download, FileText, Printer, Search, Users } from 'lucide-react';
import {
  AcademicScopeSelects,
  EMPTY_ACADEMIC_SCOPE,
  type AcademicScopeValue,
} from '@/components/filters/academic-scope-selects';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { DatePicker } from '@/components/ui/pickers';
import { Select } from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import type { CustomProps } from '@/features/engine/types';
import { useAcademicLookups } from '@/hooks/use-academic-lookups';
import { useLive } from '@/hooks/use-live';
import { fetchFeeReport } from '@/services/fees';
import { toast } from '@/stores/toast-store';

export function LiveFeesReportScreen({ reportType = 'collection' }: CustomProps & { reportType?: string }) {
  const { ready, institute_id, syear, term_id } = useLive();
  const { data: lookups } = useAcademicLookups();

  const [scope, setScope] = React.useState<AcademicScopeValue>(EMPTY_ACADEMIC_SCOPE);
  const [fromDate, setFromDate] = React.useState('');
  const [toDate, setToDate] = React.useState('');
  const [paymentMode, setPaymentMode] = React.useState('');
  const [qText, setQText] = React.useState('');
  const [applied, setApplied] = React.useState<{
    type: string;
    grade_id?: number;
    standard_id?: number;
    division_id?: number;
    from_date?: string;
    to_date?: string;
    payment_mode?: string;
    q?: string;
    seq: number;
  } | null>(null);

  const scopeKey = `${institute_id}|${syear}|${term_id ?? ''}|${reportType}`;
  const prevKey = React.useRef(scopeKey);
  React.useEffect(() => {
    if (prevKey.current !== scopeKey) {
      prevKey.current = scopeKey;
      setScope(EMPTY_ACADEMIC_SCOPE);
      setApplied(null);
    }
  }, [scopeKey]);

  const q = useQuery({
    queryKey: ['live', 'fees-report', institute_id, syear, applied],
    queryFn: () =>
      fetchFeeReport({
        type: applied!.type,
        grade_id: applied!.grade_id,
        standard_id: applied!.standard_id,
        division_id: applied!.division_id,
        from_date: applied!.from_date,
        to_date: applied!.to_date,
        payment_mode: applied!.payment_mode,
        q: applied!.q,
      }),
    enabled: ready && applied !== null,
    staleTime: 20_000,
  });

  const rep = applied ? q.data : undefined;
  const showDateMode = ['collection', 'cancel', 'refund', 'other', 'cheque_cash'].includes(reportType);

  const exportCsv = () => {
    if (!rep || !rep.rows.length) return;
    const lines = [
      rep.headings.map((h) => `"${h}"`).join(','),
      ...rep.rows.map((r) => r.map((c) => `"${String(c ?? '').replace(/"/g, '""')}"`).join(',')),
    ];
    const blob = new Blob(['\uFEFF' + lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `fees-${reportType}-report.csv`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success('CSV exported', `${rep.rows.length} rows`);
  };

  const printReport = (asPdf = false) => {
    if (!rep || !rep.rows.length) return;
    const esc = (v: unknown) =>
      String(v ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;');
    const totalsHtml = rep.totals
      ? `<div class="totals">${Object.entries(rep.totals)
          .map(([k, v]) => `<span><strong>${esc(k)}:</strong> ${esc(v)}</span>`)
          .join('')}</div>`
      : '';
    const thead = `<tr>${rep.headings.map((h) => `<th>${esc(h)}</th>`).join('')}</tr>`;
    const tbody = rep.rows
      .map((r) => `<tr>${r.map((c) => `<td>${esc(c ?? '-')}</td>`).join('')}</tr>`)
      .join('');
    const html = `<!doctype html>
<html>
<head>
  <meta charset="utf-8" />
  <title>fees-${esc(reportType)}-report</title>
  <style>
    @page { size: A4 landscape; margin: 10mm; }
    body { margin: 0; padding: 0; font-family: Arial, Helvetica, sans-serif; color: #0f172a; font-size: 11px; }
    .hdr { display: flex; justify-content: space-between; align-items: baseline; border-bottom: 2px solid #1e3a5f; padding-bottom: 6px; margin-bottom: 8px; }
    .hdr h1 { margin: 0; font-size: 15px; color: #1e3a5f; }
    .hdr span { font-size: 10px; color: #475569; }
    .totals { display: flex; flex-wrap: wrap; gap: 14px; background: #f1f5f9; padding: 6px 10px; border-radius: 4px; margin-bottom: 10px; font-size: 11px; }
    table { width: 100%; border-collapse: collapse; }
    th, td { border: 1px solid #cbd5e1; padding: 5px 7px; text-align: left; }
    th { background: #e8f0ff; color: #1e3a5f; font-weight: 700; }
    tr:nth-child(even) td { background: #f8fafc; }
  </style>
</head>
<body>
  <div class="hdr">
    <h1>${esc(rep.title)}</h1>
    <span>AY ${esc(syear)} &middot; Printed ${esc(new Date().toLocaleString())}</span>
  </div>
  ${totalsHtml}
  <table><thead>${thead}</thead><tbody>${tbody}</tbody></table>
</body>
</html>`;

    const frame = document.createElement('iframe');
    frame.style.position = 'fixed';
    frame.style.right = '0';
    frame.style.bottom = '0';
    frame.style.width = '0';
    frame.style.height = '0';
    frame.style.border = '0';
    document.body.appendChild(frame);
    const doc = frame.contentDocument || frame.contentWindow?.document;
    if (!doc) {
      document.body.removeChild(frame);
      toast.error('Print failed', 'Unable to prepare printable view');
      return;
    }
    doc.open();
    doc.write(html);
    doc.close();
    if (asPdf) {
      toast.info('Save as PDF', 'Select "Save as PDF" as destination in the print dialog.');
    }
    frame.contentWindow?.focus();
    frame.contentWindow?.print();
    setTimeout(() => {
      if (document.body.contains(frame)) document.body.removeChild(frame);
    }, 1000);
  };

  const reset = () => {
    setScope(EMPTY_ACADEMIC_SCOPE);
    setFromDate('');
    setToDate('');
    setPaymentMode('');
    setQText('');
    setApplied(null);
  };

  return (
    <div className="space-y-4">
      <Card className="p-4">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            setApplied((p) => ({
              type: reportType,
              grade_id: Number(scope.gradeId) || undefined,
              standard_id: Number(scope.standardId) || undefined,
              division_id: Number(scope.divisionId) || undefined,
              from_date: fromDate || undefined,
              to_date: toDate || undefined,
              payment_mode: paymentMode || undefined,
              q: qText.trim() || undefined,
              seq: (p?.seq ?? 0) + 1,
            }));
          }}
          className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4"
        >
          <AcademicScopeSelects value={scope} onChange={setScope} lookups={lookups} />
          {showDateMode && (
            <>
              <Field label="From Date">
                {(a) => <DatePicker id={a.id} value={fromDate} onValueChange={setFromDate} />}
              </Field>
              <Field label="To Date">
                {(a) => <DatePicker id={a.id} value={toDate} onValueChange={setToDate} />}
              </Field>
              {reportType !== 'cancel' && (
                <Field label="Payment Mode">
                  {(a) => (
                    <Select
                      id={a.id}
                      value={paymentMode || '__all'}
                      onValueChange={(v) => setPaymentMode(v === '__all' ? '' : v)}
                      options={[
                        { value: '__all', label: 'All Modes' },
                        { value: 'Cash', label: 'Cash' },
                        { value: 'UPI', label: 'UPI' },
                        { value: 'Online', label: 'Online' },
                        { value: 'Cheque', label: 'Cheque' },
                        { value: 'Bank Transfer', label: 'Bank Transfer' },
                      ]}
                    />
                  )}
                </Field>
              )}
            </>
          )}
          <Field label="Student / Enrolment">
            {(a) => <Input {...a} value={qText} onChange={(e) => setQText(e.target.value)} placeholder="Name, GR no, mobile..." />}
          </Field>
          <div className="flex items-end gap-2">
            <Button type="button" variant="outline" size="sm" onClick={reset}>
              Reset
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
          Select filters and click <strong>Search</strong> to generate the Fees Report.
        </Card>
      ) : (
        <>
          {rep?.totals && (
            <Card className="flex flex-wrap items-center justify-between gap-3 bg-primary-soft/40 px-4 py-2.5 text-sm">
              <span className="font-semibold text-navy">{rep.title}</span>
              <div className="flex flex-wrap items-center gap-4 tabular">
                {Object.entries(rep.totals).map(([k, v]) => (
                  <span key={k} className="text-text-secondary">
                    {k}: <strong className="text-navy">{String(v)}</strong>
                  </span>
                ))}
              </div>
            </Card>
          )}

          <Card className="overflow-hidden">
            {q.isLoading ? (
              <div className="space-y-2 p-4">{Array.from({ length: 5 }).map((_, i) => <Skeleton key={i} className="h-10 w-full" />)}</div>
            ) : !rep || rep.rows.length === 0 ? (
              <p className="p-8 text-center text-sm text-text-secondary">No records found for the selected filters.</p>
            ) : (
              <>
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-background/40 px-4 py-2.5">
                  <span className="text-xs font-medium text-text-secondary">
                    Showing <strong className="text-navy">{rep.rows.length}</strong> records
                  </span>
                  <div className="flex flex-wrap items-center gap-2">
                    <Button type="button" variant="outline" size="sm" onClick={exportCsv}>
                      <Download className="size-3.5" />
                      Export CSV
                    </Button>
                    <Button type="button" variant="outline" size="sm" onClick={() => printReport(true)}>
                      <FileText className="size-3.5" />
                      Export PDF
                    </Button>
                    <Button type="button" variant="outline" size="sm" onClick={() => printReport(false)}>
                      <Printer className="size-3.5" />
                      Print
                    </Button>
                  </div>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[47.5rem] text-left text-sm tabular">
                    <thead className="border-b border-border bg-background text-support font-semibold text-text-secondary">
                      <tr>{rep.headings.map((h, i) => <th key={i} className="px-4 py-2.5">{h}</th>)}</tr>
                    </thead>
                    <tbody className="divide-y divide-border">
                      {rep.rows.map((r, ri) => (
                        <tr key={ri} className="hover:bg-background/60">
                          {r.map((c, ci) => <td key={ci} className="px-4 py-2.5">{String(c ?? '-')}</td>)}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </>
            )}
          </Card>
        </>
      )}
    </div>
  );
}
