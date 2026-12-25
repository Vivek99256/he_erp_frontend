'use client';
import * as React from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Field } from '@/components/ui/field';
import { Input, SearchInput, Textarea } from '@/components/ui/input';
import { Pagination } from '@/components/ui/pagination';
import { DatePicker } from '@/components/ui/pickers';
import { Select } from '@/components/ui/select';
import { EmptyState, ErrorState } from '@/components/ui/states';
import { FormDialog } from '@/features/exam/common';
import { day, HEAD, Loading, TABLE, TD, TH } from '@/features/finance/deposit/common';
import { today, useDebounced } from '@/features/office/common';
import { ConfirmDelete } from '@/features/transport/master-screen';
import { useLive } from '@/hooks/use-live';
import { deleteTraining, fetchTraining, saveTraining, type TrainingEntry, type TrainingList } from '@/services/people-records';
import { toast } from '@/stores/toast-store';
import { fieldErrors, PAGE_SIZES } from './common';

const ALL = 'all';
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const opts = (list: string[]) => list.map((x) => ({ value: x, label: cap(x) }));

/** Training & Placement: the register of industrial training and placement drives. */
export function TrainingScreen() {
  const qc = useQueryClient();
  const { ready, institute_id } = useLive();
  const [search, setSearch] = React.useState('');
  const term = useDebounced(search.trim());
  const [type, setType] = React.useState(ALL);
  const [status, setStatus] = React.useState(ALL);
  const [page, setPage] = React.useState(1);
  const [size, setSize] = React.useState(25);
  const [editing, setEditing] = React.useState<TrainingEntry | 'new' | null>(null);
  const [removing, setRemoving] = React.useState<TrainingEntry | null>(null);
  React.useEffect(() => { setPage(1); }, [term, type, status, institute_id]);
  const q = useQuery({
    queryKey: ['live', 'people-training', institute_id, term, type, status, page, size],
    queryFn: () => fetchTraining({ q: term || undefined, type: type === ALL ? undefined : type, status: status === ALL ? undefined : status, page, per_page: size }),
    enabled: ready, staleTime: 0, retry: false,
  });
  const refresh = () => qc.invalidateQueries({ queryKey: ['live', 'people-training'] });
  const filtered = !!term || type !== ALL || status !== ALL;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <div className="w-72 max-w-full"><SearchInput aria-label="Search training and placement" placeholder="Search title, company or job role" value={search} onChange={(e) => setSearch(e.target.value)} onClear={() => setSearch('')} /></div>
          <div className="w-48"><Select aria-label="Type" value={type} onValueChange={setType} options={[{ value: ALL, label: 'All types' }, ...opts(q.data?.options.types ?? [])]} /></div>
          <div className="w-40"><Select aria-label="Status" value={status} onValueChange={setStatus} options={[{ value: ALL, label: 'All statuses' }, ...opts(q.data?.options.statuses ?? [])]} /></div>
        </div>
        <Button onClick={() => setEditing('new')} disabled={!q.data}><Plus className="size-3.5" />Add entry</Button>
      </div>
      <Card className="overflow-hidden">
        {q.error ? <ErrorState description={(q.error as Error).message} onRetry={() => q.refetch()} /> : !q.data ? <Loading /> : q.data.data.length === 0 ? (
          <EmptyState title={filtered ? 'Nothing matches' : 'No training or placement entries yet'} description={filtered ? 'Try a different search or filter.' : 'Add the first industrial training or placement drive.'} />
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className={`${TABLE} min-w-[54rem]`}>
                <thead className={HEAD}><tr><th className={TH}>Date</th><th className={TH}>Title</th><th className={TH}>Type</th><th className={TH}>Eligible</th><th className={TH}>Register by</th><th className={TH}>Status</th><th className={`${TH} w-24 text-right`}>Actions</th></tr></thead>
                <tbody className="divide-y divide-border">
                  {q.data.data.map((r) => (
                    <tr key={r.id} className="hover:bg-background/60">
                      <td className={TD}>{day(r.date)}</td>
                      <td className={TD}><span className="font-medium">{r.placement_title || '-'}</span><span className="block text-support text-text-secondary">{[r.organized_by, r.jobrole, r.location].filter(Boolean).join(' · ')}</span></td>
                      <td className={TD}>{r.type}<span className="block text-support text-text-secondary">{r.mode}</span></td>
                      <td className={TD}>{[r.eligible_course, r.eligible_branch, r.passing_year].filter(Boolean).join(' · ') || '-'}</td>
                      <td className={TD}>{day(r.deadline_registration)}</td>
                      <td className={TD}><Badge variant={r.status === 'completed' ? 'success' : r.status === 'cancelled' ? 'danger' : r.status === 'ongoing' ? 'info' : 'warning'}>{cap(r.status)}</Badge></td>
                      <td className={`${TD} text-right`}><span className="inline-flex gap-1">
                        <Button size="sm" variant="ghost" aria-label="Edit entry" onClick={() => setEditing(r)}><Pencil className="size-3.5" /></Button>
                        <Button size="sm" variant="ghost" aria-label="Delete entry" onClick={() => setRemoving(r)}><Trash2 className="size-3.5 text-danger-fg" /></Button>
                      </span></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <Pagination page={page - 1} pageCount={q.data.meta.last_page} pageSize={size} total={q.data.meta.total} onPageChange={(p) => setPage(p + 1)} onPageSizeChange={(n) => { setSize(n); setPage(1); }} sizes={PAGE_SIZES} />
          </>
        )}
      </Card>
      {editing && q.data && <TrainingDialog row={editing === 'new' ? null : editing} options={q.data.options} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); refresh(); }} />}
      <ConfirmDelete open={!!removing} noun="entry" onClose={() => setRemoving(null)} onConfirm={async () => {
        if (!removing) return;
        try { toast.success('Entry deleted', (await deleteTraining(removing.id)).message); refresh(); } catch (err) { toast.error('Not deleted', (err as Error).message); }
      }} />
    </div>
  );
}

const KEYS = ['type', 'mode', 'status', 'placement_title', 'date', 'organized_by', 'location', 'description', 'eligible_course', 'eligible_branch', 'passing_year', 'jobrole', 'deadline_registration', 'joining_date', 'feedback'] as const;
type Key = (typeof KEYS)[number];

function TrainingDialog({ row, options, onClose, onSaved }: { row: TrainingEntry | null; options: TrainingList['options']; onClose: () => void; onSaved: () => void }) {
  const [v, setV] = React.useState<Record<Key, string>>(() => ({
    ...(Object.fromEntries(KEYS.map((k) => [k, String(row?.[k] ?? '')])) as Record<Key, string>),
    ...(row ? {} : { status: 'upcoming', date: today() }),
  }));
  const [errors, setErrors] = React.useState<Record<string, string>>({});
  const [saving, setSaving] = React.useState(false);
  const set = (k: Key, x: string) => setV((s) => ({ ...s, [k]: x }));

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const bad: Record<string, string> = {};
    if (!v.type) bad.type = 'Choose the type.';
    if (!v.mode) bad.mode = 'Choose the mode.';
    if (!v.status) bad.status = 'Choose the status.';
    if (!v.placement_title.trim()) bad.placement_title = 'Title is required.';
    if (!v.date) bad.date = 'Date is required.';
    if (v.deadline_registration && v.date && v.deadline_registration > v.date) bad.deadline_registration = 'The deadline cannot be after the date.';
    setErrors(bad);
    if (Object.keys(bad).length) return;
    setSaving(true);
    try {
      toast.success('Saved', (await saveTraining(row?.id ?? null, Object.fromEntries(KEYS.map((k) => [k, v[k].trim()])))).message);
      onSaved();
    } catch (err) { setErrors(fieldErrors(err)); toast.error('Not saved', (err as Error).message); } finally { setSaving(false); }
  };

  const text = (k: Key, label: string, max: number, required = false) => (
    <Field label={label} required={required} error={errors[k]}>{(a) => <Input {...a} maxLength={max} value={v[k]} onChange={(e) => set(k, e.target.value)} />}</Field>
  );
  const pick = (k: Key, label: string, list: string[]) => (
    <Field label={label} required error={errors[k]}>{(a) => <Select {...a} value={v[k]} placeholder="Choose" options={opts(list)} onValueChange={(x) => set(k, x)} />}</Field>
  );
  const date = (k: Key, label: string, required = false) => (
    <Field label={label} required={required} error={errors[k]}>{(a) => <DatePicker id={a.id} value={v[k]} onValueChange={(x) => set(k, x)} aria-invalid={a['aria-invalid']} aria-describedby={a['aria-describedby']} />}</Field>
  );
  const area = (k: Key, label: string) => (
    <div className="sm:col-span-3"><Field label={label} error={errors[k]}>{(a) => <Textarea {...a} rows={3} maxLength={2000} value={v[k]} onChange={(e) => set(k, e.target.value)} />}</Field></div>
  );

  return (
    <FormDialog open size="lg" title={row ? 'Edit training or placement' : 'Add training or placement'} onClose={onClose} onSubmit={submit} saving={saving}>
      <div className="grid gap-3 sm:grid-cols-3">
        {pick('type', 'Type', options.types)}
        {pick('mode', 'Mode', options.modes)}
        {pick('status', 'Status', options.statuses)}
        <div className="sm:col-span-2">{text('placement_title', 'Title', 255, true)}</div>
        {date('date', 'Date', true)}
        {text('organized_by', 'Organised by', 255)}
        {text('location', 'Location', 255)}
        {text('jobrole', 'Job role', 255)}
        {text('eligible_course', 'Eligible course', 255)}
        {text('eligible_branch', 'Eligible branch', 255)}
        {text('passing_year', 'Passing year', 50)}
        {date('deadline_registration', 'Registration deadline')}
        {date('joining_date', 'Joining date')}
        {area('description', 'Description')}
        {area('feedback', 'Feedback')}
      </div>
    </FormDialog>
  );
}
