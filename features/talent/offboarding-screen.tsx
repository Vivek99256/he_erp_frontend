'use client';
import * as React from 'react';
import { useQuery } from '@tanstack/react-query';
import { Download, Pencil, Plus, Upload } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { Select } from '@/components/ui/select';
import { EmptyState, ErrorState } from '@/components/ui/states';
import { useLive } from '@/hooks/use-live';
import { fmtDate } from '@/lib/mock/gen';
import { fetchExit, fetchExitDocument, fetchOffboarding, saveClearance, saveExit, saveExitDocument, type ExitCase, type Offboarding } from '@/services/mobility';
import { toast } from '@/stores/toast-store';
import { downloadCsv } from '@/features/competency/csv';
import { Loading, Table, Td } from '@/features/competency/shared';
import type { Run } from './interviews-tab';
import { nice } from './journey-dialog';
import { RecordForm, type FormField } from './record-form';
import { saveBase64 } from './save-file';
import { useRunAndReload } from './use-run';

const choices = (values: string[]) => values.map((value) => ({ value, label: nice(value) }));
const day = (v: unknown) => (v ? fmtDate(String(v)) : '-');

/** People & Competency > Talent Management > Offboarding. */
export function OffboardingScreen() {
  const { ready } = useLive();
  const q = useQuery({ queryKey: ['live', 'offboarding'], queryFn: fetchOffboarding, enabled: ready });
  const run = useRunAndReload(['offboarding', 'exit']);
  const [edit, setEdit] = React.useState<ExitCase | 'new' | null>(null);
  const [open, setOpen] = React.useState<ExitCase | null>(null);
  if (q.isError) return <ErrorState description={(q.error as Error).message} onRetry={() => q.refetch()} />;
  if (!q.data) return <Loading />;
  const data: Offboarding = q.data;
  const staff = data.staff.map((s) => ({ value: String(s.id), label: s.name }));
  const fields: FormField[] = [
    ...(edit === 'new' ? [{ key: 'employee_id', label: 'Employee', type: 'select' as const, required: true, options: staff }] : []),
    { key: 'exit_type', label: 'Exit type', type: 'select', options: choices(['resignation', 'termination', 'retirement', 'end-of-contract', 'absconding']) },
    { key: 'status', label: 'Status', type: 'select', options: choices(['initiated', 'notice-period', 'clearance', 'exit-interview', 'awaiting-fnf', 'closed', 'cancelled']) },
    { key: 'notice_date', label: 'Notice date', type: 'date' }, { key: 'last_working_day', label: 'Last working day', type: 'date' },
    { key: 'manager_id', label: 'Manager', type: 'select', options: staff }, { key: 'location', label: 'Location' },
    { key: 'exit_reason', label: 'Reason', type: 'area' },
    ...(edit === 'new' ? [] : [{ key: 'exit_interview_done', label: 'Exit interview', type: 'select' as const, options: [{ value: '1', label: 'Done' }, { value: '0', label: 'Not done' }] },
      { key: 'exit_interview_date', label: 'Interview date', type: 'date' as const }, { key: 'exit_interview_notes', label: 'Interview notes', type: 'area' as const }]),
  ];
  const active = data.cases.filter((c) => !['closed', 'cancelled'].includes(c.status));

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {([['Exits in progress', active.length], ['Clearance pending', active.filter((c) => c.clearances_done < c.clearances_total).length],
          ['Exit interview pending', active.filter((c) => !c.exit_interview_done).length], ['Closed', data.cases.filter((c) => c.status === 'closed').length]] as const)
          .map(([label, n]) => <Card key={label} className="p-3"><p className="text-support text-text-secondary">{label}</p><p className="text-lg font-semibold tabular text-navy">{n}</p></Card>)}
      </div>
      <Card className="overflow-hidden">
        <div className="flex justify-end gap-2 border-b border-border p-3">
          <Button variant="outline" disabled={!data.cases.length} onClick={() => downloadCsv('exits.csv', ['Employee', 'Department', 'Exit type', 'Notice date', 'Last working day', 'Status', 'Clearances'],
            data.cases.map((c) => [c.employee, c.department as string, nice(c.exit_type), c.notice_date as string, c.last_working_day as string, nice(c.status), `${c.clearances_done}/${c.clearances_total}`]))}><Download />Export</Button>
          <Button onClick={() => setEdit('new')}><Plus />Start offboarding</Button>
        </div>
        {!data.cases.length ? <EmptyState title="No exit cases" description="Start one when somebody is leaving." /> : (
          <Table head={['Employee', 'Exit type', 'Last working day', 'Clearances', 'Status', 'Actions']}>
            {data.cases.map((c) => (
              <tr key={c.id}>
                <Td><button type="button" className="text-left font-medium text-primary hover:underline" onClick={() => setOpen(c)}>{c.employee}</button><span className="block text-support text-text-secondary">{c.department}</span></Td>
                <Td>{nice(c.exit_type)}</Td>
                <Td>{day(c.last_working_day)}</Td>
                <Td className="tabular">{c.clearances_done} of {c.clearances_total}</Td>
                <Td><Badge variant={c.status === 'closed' ? 'success' : c.status === 'cancelled' ? 'neutral' : 'warning'}>{nice(c.status)}</Badge></Td>
                <Td><Button variant="ghost" size="icon-sm" aria-label={`Edit ${c.employee}`} onClick={() => setEdit(c)}><Pencil /></Button></Td>
              </tr>
            ))}
          </Table>
        )}
      </Card>
      {edit && <RecordForm title={edit === 'new' ? 'Start offboarding' : `Exit of ${edit.employee}`} description="The employee's login is not switched off from here."
        fields={fields} initial={edit === 'new' ? { exit_type: 'resignation' } : edit} onClose={() => setEdit(null)} onSave={(values) => run(async () => saveExit(edit === 'new' ? null : edit.id, await values()))} />}
      {open && <ExitDialog exit={open} run={run} onClose={() => setOpen(null)} />}
    </div>
  );
}

function ExitDialog({ exit, run, onClose }: { exit: ExitCase; run: Run; onClose: () => void }) {
  const q = useQuery({ queryKey: ['live', 'exit', exit.id], queryFn: () => fetchExit(exit.id) });
  const [uploading, setUploading] = React.useState<{ id: number; title: string } | null>(null);
  const download = async (id: number) => { try { saveBase64(await fetchExitDocument(id)); } catch (e) { toast.error((e as Error).message); } };

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent size="lg" title={exit.employee} description={`${nice(exit.exit_type)} · last working day ${day(exit.last_working_day)}`}>
        {q.isError ? <ErrorState description={(q.error as Error).message} onRetry={() => q.refetch()} /> : !q.data ? <Loading /> : (
          <div className="max-h-[65vh] space-y-3 overflow-y-auto text-sm">
            <h3 className="font-semibold text-navy">Clearances</h3>
            <ul className="divide-y divide-border">
              {q.data.clearances.map((c) => (
                <li key={c.id} className="flex flex-wrap items-center justify-between gap-2 py-1.5">
                  <span className="text-navy">{c.label}<span className="block text-support text-text-secondary">{c.department_key}</span></span>
                  <Select aria-label={`Status of ${c.label}`} value={c.status} onValueChange={(s) => run(() => saveClearance(c.id, s))} options={choices(['pending', 'cleared', 'not_applicable'])} />
                </li>
              ))}
            </ul>
            <h3 className="font-semibold text-navy">Documents</h3>
            <ul className="divide-y divide-border">
              {q.data.documents.map((d) => (
                <li key={d.id} className="flex flex-wrap items-center justify-between gap-2 py-1.5">
                  <span className="text-navy">{d.title}<span className="block text-support text-text-secondary">{d.file_name ?? 'No file'}</span></span>
                  <span className="flex items-center gap-1">
                    <Select aria-label={`Status of ${d.title}`} value={d.status} onValueChange={(status) => run(() => saveExitDocument(d.id, { status }))} options={choices(['pending', 'submitted', 'issued', 'verified'])} />
                    <Button variant="ghost" size="icon-sm" aria-label={`Upload ${d.title}`} onClick={() => setUploading(d)}><Upload /></Button>
                    {d.has_file && <Button variant="ghost" size="icon-sm" aria-label={`Download ${d.title}`} onClick={() => download(d.id)}><Download /></Button>}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        )}
        {uploading && <RecordForm title={uploading.title} fields={[{ key: 'file', label: 'File (PDF, Word or image, 5 MB)', type: 'file', accept: '.pdf,.doc,.docx,.jpg,.jpeg,.png' }]}
          onClose={() => setUploading(null)} onSave={(values) => run(async () => saveExitDocument(uploading.id, await values()))} />}
      </DialogContent>
    </Dialog>
  );
}
