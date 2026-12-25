'use client';
import * as React from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Download, FileSearch, Upload } from 'lucide-react';
import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { Field } from '@/components/ui/field';
import { Pagination } from '@/components/ui/pagination';
import { ErrorState } from '@/components/ui/states';
import { useLive } from '@/hooks/use-live';
import { fetchLeaveImportLookups, previewLeaveImport, runLeaveImport, type ImportFile, type LeaveImportResult } from '@/services/pbas-hr';
import { toast } from '@/stores/toast-store';
import { day, HEAD, Loading, TABLE, TD, TH } from '@/features/finance/deposit/common';
import { readBase64 } from './common';

const TEMPLATE = 'employee_name,employee_no,type,leave_date,leave,slot,reason\r\nFirst Last,,Casual Leave,15-07-2026,2,,Family function\r\nFirst Last,,Sick Leave,20-07-2026,0.5,first,Fever\r\n';

function downloadTemplate() {
  const url = URL.createObjectURL(new Blob([TEMPLATE], { type: 'text/csv' }));
  const a = document.createElement('a');
  a.href = url; a.download = 'leave-import-template.csv'; a.click();
  URL.revokeObjectURL(url);
}

const STATUS = { ready: ['success', 'Ready'], skip: ['neutral', 'Skipped'], error: ['danger', 'Error'] } as const;

/** HRMS > Leave Management > Import Leave: choose a file, check every row, then confirm the import. */
export function LeaveImportScreen() {
  const qc = useQueryClient();
  const { ready, institute_id } = useLive();
  const [file, setFile] = React.useState<ImportFile | null>(null);
  const [error, setError] = React.useState('');
  const [result, setResult] = React.useState<LeaveImportResult | null>(null);
  const [imported, setImported] = React.useState('');
  const [busy, setBusy] = React.useState(false);
  const [confirming, setConfirming] = React.useState(false);
  const [page, setPage] = React.useState(1);
  const [size, setSize] = React.useState(25);
  const q = useQuery({ queryKey: ['live', 'pbas-leave-import', institute_id], queryFn: fetchLeaveImportLookups, enabled: ready, staleTime: 0, retry: false });
  React.useEffect(() => { setFile(null); setResult(null); setImported(''); setError(''); }, [institute_id]);
  if (!ready || q.isLoading) return <Loading />;
  if (q.error || !q.data) return <ErrorState description={(q.error as Error)?.message ?? 'Could not load'} onRetry={() => q.refetch()} />;

  const pick = async (f?: File) => {
    setResult(null); setImported(''); setError(''); setFile(null);
    if (!f) return;
    if (!/\.(xlsx|xls|csv)$/i.test(f.name)) { setError('Choose an Excel (.xlsx, .xls) or CSV file.'); return; }
    if (f.size > 2 * 1048576) { setError('The file is larger than 2 MB.'); return; }
    try { setFile({ file_name: f.name, content: await readBase64(f) }); } catch (err) { setError((err as Error).message); }
  };
  const check = async () => {
    if (!file) { setError('Choose a file first.'); return; }
    setBusy(true); setError(''); setImported('');
    try { setResult(await previewLeaveImport(file)); setPage(1); } catch (err) { setResult(null); setError((err as Error).message); } finally { setBusy(false); }
  };
  const run = async () => {
    if (!file) return;
    setBusy(true);
    try {
      const res = await runLeaveImport(file);
      setImported(res.message); setResult(null); setFile(null); setConfirming(false);
      toast.success('Imported', res.message);
      qc.invalidateQueries({ queryKey: ['live'] });
    } catch (err) { setConfirming(false); toast.error('Not imported', (err as Error).message); } finally { setBusy(false); }
  };

  const rows = result?.rows ?? [];
  const pages = Math.max(1, Math.ceil(rows.length / size));
  return (
    <div className="space-y-4">
      {imported && <Alert variant="success" title={imported}>The entries are saved as approved leave.</Alert>}
      <Card className="space-y-3 p-4">
        <p className="text-sm text-text-secondary">Enter past leave from a spreadsheet. Columns: employee_name (or employee_no), type, leave_date (dd-mm-yyyy), leave (number of days, or 0.5), slot (first or second, for a half day), reason. At most {q.data.max_rows} rows. Nothing is saved until you have checked the rows and confirmed.</p>
        <p className="text-support text-text-secondary">Leave types: {q.data.leave_types.map((t) => t.name).join(', ')}.</p>
        <Field label="Spreadsheet" required error={error} helper=".xlsx, .xls or .csv, up to 2 MB.">
          {(a) => <input {...a} key={imported} type="file" accept=".xlsx,.xls,.csv" className="block w-full text-sm file:mr-3 file:rounded-control file:border file:border-border file:bg-surface file:px-3 file:py-1.5 file:text-sm file:text-foreground" onChange={(e) => pick(e.target.files?.[0])} />}
        </Field>
        <div className="flex flex-wrap justify-end gap-2">
          <Button type="button" variant="outline" onClick={downloadTemplate}><Download className="size-3.5" />CSV template</Button>
          <Button type="button" onClick={check} loading={busy && !confirming} disabled={!file}><FileSearch className="size-3.5" />Check the file</Button>
        </div>
      </Card>
      {result && (
        <Card className="overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border p-4">
            <p className="text-sm"><b>{result.ready}</b> ready · <b>{result.skipped}</b> already on record · <b>{result.errors}</b> with errors{result.errors > 0 ? ' (these will not be imported)' : ''}</p>
            <Button onClick={() => setConfirming(true)} disabled={result.ready === 0}><Upload className="size-3.5" />Import {result.ready} {result.ready === 1 ? 'entry' : 'entries'}</Button>
          </div>
          {rows.length === 0 ? <p className="p-4 text-sm text-text-secondary">The file has no data rows.</p> : (
            <>
              <div className="overflow-x-auto">
                <table className={`${TABLE} min-w-[48rem]`}>
                  <thead className={HEAD}><tr><th className={TH}>Row</th><th className={TH}>Employee</th><th className={TH}>Leave type</th><th className={TH}>From</th><th className={TH}>To</th><th className={`${TH} text-right`}>Days</th><th className={TH}>Result</th></tr></thead>
                  <tbody className="divide-y divide-border">
                    {rows.slice((page - 1) * size, page * size).map((r) => (
                      <tr key={r.line}>
                        <td className={TD}>{r.line}</td><td className={TD}>{r.employee}</td><td className={TD}>{r.type}</td><td className={TD}>{day(r.from_date)}</td><td className={TD}>{day(r.to_date)}</td><td className={`${TD} text-right`}>{r.days}</td>
                        <td className={TD}><Badge variant={STATUS[r.status][0]}>{STATUS[r.status][1]}</Badge>{r.message && <span className="block text-support text-text-secondary">{r.message}</span>}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {rows.length > 25 && <Pagination page={page - 1} pageCount={pages} pageSize={size} total={rows.length} onPageChange={(p) => setPage(p + 1)} onPageSizeChange={(n) => { setSize(n); setPage(1); }} sizes={[25, 50, 100]} />}
            </>
          )}
        </Card>
      )}
      <Dialog open={confirming} onOpenChange={(o) => !o && !busy && setConfirming(false)}>
        {result && (
          <DialogContent size="sm" title={`Import ${result.ready} leave ${result.ready === 1 ? 'entry' : 'entries'}?`}
            footer={<><Button variant="outline" disabled={busy} onClick={() => setConfirming(false)}>Cancel</Button><Button loading={busy} onClick={run}>Import</Button></>}>
            <p className="text-sm text-text-secondary">They are added as approved leave of these employees. There is no undo from this screen.</p>
          </DialogContent>
        )}
      </Dialog>
    </div>
  );
}
