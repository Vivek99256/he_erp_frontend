'use client';
import * as React from 'react';
import { useQuery } from '@tanstack/react-query';
import { MessageSquare } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { Textarea } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { ErrorState } from '@/components/ui/states';
import { useLive } from '@/hooks/use-live';
import { fmtDate } from '@/lib/mock/gen';
import { addComment, deleteRecord, fetchComments, fetchRecordsOf, saveRecord, type Field, type Records, type Row } from '@/services/records';
import { Loading } from '@/features/competency/shared';
import type { FormField } from '@/features/talent/record-form';
import { RecordsCard } from '@/features/talent/records-card';
import { useRunAndReload } from '@/features/talent/use-run';

const show = (field: Field, value: Row[string]) => {
  if (field.type === 'bool') return Number(value) ? 'Yes' : 'No';
  if (value === null || value === '') return '-';
  if (field.options) return field.options.find((o) => o.value === String(value))?.label ?? '-';
  if (field.type === 'date') return fmtDate(String(value));
  return String(value);
};

const formField = (f: Field): FormField => ({
  key: f.key, label: f.label, required: f.required,
  type: f.type === 'bool' ? 'select' : f.type,
  options: f.type === 'bool' ? [{ value: '1', label: 'Yes' }, { value: '0', label: 'No' }] : f.options ?? undefined,
});

/** A list with add, edit and delete, drawn from the field descriptions the API sends. */
export function RecordScreen({ type }: { type: string }) {
  const { ready } = useLive();
  const q = useQuery({ queryKey: ['live', 'records', type], queryFn: () => fetchRecordsOf(type), enabled: ready });
  if (q.isError) return <ErrorState description={(q.error as Error).message} onRetry={() => q.refetch()} />;
  if (!q.data) return <Loading />;
  return <List type={type} data={q.data} />;
}

function List({ type, data }: { type: string; data: Records }) {
  const run = useRunAndReload(['records']);
  const [open, setOpen] = React.useState<Row | null>(null);
  const columns: [string, (r: Row) => string, (r: Row) => string][] = [
    ...data.fields.slice(0, data.columns).map((f) => [f.label, (r: Row) => show(f, r[f.key]), (r: Row) => show(f, r[f.key])] as [string, (r: Row) => string, (r: Row) => string]),
    ...Object.entries(data.computed).map(([key, label]) => [label, (r: Row) => String(Number(r[key] ?? 0)), (r: Row) => String(Number(r[key] ?? 0))] as [string, (r: Row) => string, (r: Row) => string]),
  ];
  // Times come back with seconds; the form takes hours and minutes.
  const rows = data.rows.map((r) => Object.fromEntries(Object.entries(r).map(([k, v]) => [k, data.fields.find((f) => f.key === k)?.type === 'time' && v ? String(v).slice(0, 5) : v])) as Row);
  const initial = Object.fromEntries(data.fields.filter((f) => f.required && f.options && ['status', 'priority', 'kind'].includes(f.key)).map((f) => [f.key, f.options![0]?.value]));

  return (
    <>
      <RecordsCard one={data.one} rows={rows} columns={columns} fields={data.fields.map(formField)} run={run} initial={initial}
        save={(id, body) => saveRecord(type, id, body)} remove={(id) => deleteRecord(type, id)}
        actions={type === 'tickets' ? (r) => <Button variant="ghost" size="icon-sm" aria-label={`Comments on ${r.title}`} onClick={() => setOpen(r)}><MessageSquare /></Button> : undefined} />
      {open && <Comments ticket={open} onClose={() => setOpen(null)} />}
    </>
  );
}

function Comments({ ticket, onClose }: { ticket: Row; onClose: () => void }) {
  const q = useQuery({ queryKey: ['live', 'records', 'comments', ticket.id], queryFn: () => fetchComments(ticket.id) });
  const run = useRunAndReload(['records']);
  const [text, setText] = React.useState('');
  const [visibility, setVisibility] = React.useState('internal');

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent size="lg" title={`${ticket.code}: ${ticket.title}`} description="Comments">
        <div className="max-h-[50vh] space-y-2 overflow-y-auto">
          {!q.data ? <Loading /> : q.data.map((c) => (
            <div key={c.id} className="border-b border-border pb-2">
              <p className="text-support text-text-secondary">{c.name} · {c.visibility === 'customer' ? 'Customer visible' : 'Internal'}</p>
              <p className="whitespace-pre-wrap">{c.comment}</p>
            </div>
          ))}
        </div>
        <div className="space-y-2 pt-3">
          <Textarea aria-label="Comment" rows={3} maxLength={5000} value={text} onChange={(e) => setText(e.target.value)} />
          <div className="flex justify-end gap-2">
            <Select className="w-48" aria-label="Who can see it" value={visibility} onValueChange={setVisibility} options={[{ value: 'internal', label: 'Internal' }, { value: 'customer', label: 'Customer visible' }]} />
            <Button disabled={!text.trim()} onClick={async () => { if (await run(() => addComment(ticket.id, { comment: text.trim(), visibility }))) setText(''); }}>Add comment</Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
