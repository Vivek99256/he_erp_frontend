'use client';
import * as React from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Plus, Trash2 } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Field } from '@/components/ui/field';
import { Input, Textarea } from '@/components/ui/input';
import { DatePicker } from '@/components/ui/pickers';
import { Select } from '@/components/ui/select';
import { FormDialog } from '@/features/exam/common';
import { day } from '@/features/finance/deposit/common';
import { OpenFile, today } from '@/features/office/common';
import { ConfirmDelete } from '@/features/transport/master-screen';
import { deleteCircular, fetchCirculars, saveCircular, type CircularRow } from '@/services/comm-content';
import { toast } from '@/stores/toast-store';
import { ClassTargets, EMPTY_TARGETS, FILE_INPUT, ListCard, ListFilters, MB, readUpload, saveError, targetBody, TD, TH, useListState } from './common';

/** Circulars and events sent to classes (legacy: circular). */
export function CircularScreen() {
  const list = useListState();
  const qc = useQueryClient();
  const [type, setType] = React.useState('all');
  const [adding, setAdding] = React.useState(false);
  const [removing, setRemoving] = React.useState<CircularRow | null>(null);
  const params = { ...list.params, type: type === 'all' ? undefined : type };
  const q = useQuery({ queryKey: ['live', 'comm-circulars', list.institute_id, list.syear, list.term_id, params], queryFn: () => fetchCirculars(params), enabled: list.ready, staleTime: 0, retry: false });
  const types = q.data?.meta.types ?? [];
  const refresh = () => qc.invalidateQueries({ queryKey: ['live', 'comm-circulars'] });
  return (
    <div className="space-y-4">
      <ListFilters scope={list.scope} onScope={list.setScope} search={list.search} onSearch={list.setSearch} placeholder="Search title or message"
        action={<Button onClick={() => setAdding(true)}><Plus className="size-3.5" />Add circular</Button>}>
        <Field label="Type" className="w-36">{(a) => <Select {...a} value={type} onValueChange={(v) => { setType(v); list.setPage(1); }} options={[{ value: 'all', label: 'All types' }, ...types.map((t) => ({ value: String(t.id), label: t.type }))]} />}</Field>
      </ListFilters>
      <ListCard query={q} list={list} rows={q.data?.data} meta={q.data?.meta} filtered={list.filtered || type !== 'all'}
        empty={{ title: 'No circulars yet', description: 'Circulars you add for this academic year appear here and in the student app.' }}
        head={<><th className={TH}>Date</th><th className={TH}>Type</th><th className={TH}>Title and message</th><th className={TH}>Semester</th><th className={TH}>Division</th><th className={TH}>File</th><th className={`${TH} w-16 text-right`}>Actions</th></>}
        row={(r) => (
          <tr key={r.id} className="hover:bg-background/60">
            <td className={`${TD} whitespace-nowrap`}>{day(r.date)}</td>
            <td className={TD}><Badge variant={r.type === 'Event' ? 'info' : 'default'}>{r.type ?? '-'}</Badge></td>
            <td className={TD}><span className="font-medium">{r.title}</span>{r.message && <span className="block max-w-md whitespace-pre-wrap text-support text-text-secondary">{r.message}</span>}</td>
            <td className={TD}>{r.standard}</td>
            <td className={TD}>{r.division ?? '-'}</td>
            <td className={TD}>{r.has_file ? <OpenFile path={`comm/circulars/${r.id}/file`} label="View" /> : '-'}</td>
            <td className={`${TD} text-right`}><Button size="sm" variant="ghost" aria-label={`Delete circular ${r.title}`} onClick={() => setRemoving(r)}><Trash2 className="size-3.5" /></Button></td>
          </tr>
        )} />
      {adding && <CircularDialog types={types} onClose={() => setAdding(false)} onSaved={() => { setAdding(false); refresh(); }} />}
      <ConfirmDelete open={!!removing} noun="circular" onClose={() => setRemoving(null)} onConfirm={async () => {
        if (!removing) return;
        try { toast.success('Deleted', (await deleteCircular(removing.id)).message); refresh(); } catch (err) { toast.error('Not deleted', (err as Error).message); }
      }} />
    </div>
  );
}

function CircularDialog({ types, onClose, onSaved }: { types: { id: number; type: string }[]; onClose: () => void; onSaved: () => void }) {
  const [v, setV] = React.useState({ date: today(), title: '', message: '', type: '' });
  const [targets, setTargets] = React.useState(EMPTY_TARGETS);
  const [file, setFile] = React.useState<File | null>(null);
  const [notify, setNotify] = React.useState(true);
  const [errors, setErrors] = React.useState<Record<string, string>>({});
  const [saving, setSaving] = React.useState(false);
  const set = (k: keyof typeof v, x: string) => setV((s) => ({ ...s, [k]: x }));
  const type = v.type || String(types[0]?.id ?? '');
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const bad: Record<string, string> = {};
    if (!v.title.trim()) bad.title = 'Title is required.';
    if (!type) bad.type = 'Choose the type.';
    if (file && file.size > 4 * MB) bad.file = 'The file is larger than 4 MB.';
    const cls = targetBody(targets, bad);
    setErrors(bad);
    if (Object.keys(bad).length) return;
    setSaving(true);
    try {
      const upload = file ? await readUpload(file) : undefined;
      toast.success('Saved', (await saveCircular({ date: v.date, title: v.title.trim(), message: v.message.trim(), type: Number(type), ...cls, file: upload, notify })).message);
      onSaved();
    } catch (err) { saveError(err, setErrors); } finally { setSaving(false); }
  };
  return (
    <FormDialog open size="lg" title="Add circular" onClose={onClose} onSubmit={submit} saving={saving}>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Date" required error={errors.date}>{(a) => <DatePicker id={a.id} value={v.date} onValueChange={(x) => set('date', x)} />}</Field>
        <Field label="Type" required error={errors.type}>{(a) => <Select {...a} value={type} onValueChange={(x) => set('type', x)} options={types.map((t) => ({ value: String(t.id), label: t.type }))} />}</Field>
        <div className="sm:col-span-2"><Field label="Title" required error={errors.title}>{(a) => <Input {...a} maxLength={250} value={v.title} onChange={(e) => set('title', e.target.value)} />}</Field></div>
        <div className="sm:col-span-2"><Field label="Message" error={errors.message}>{(a) => <Textarea {...a} maxLength={5000} value={v.message} onChange={(e) => set('message', e.target.value)} />}</Field></div>
      </div>
      <ClassTargets value={targets} onChange={setTargets} errors={errors} />
      <Field label="File" error={errors.file} helper="PDF, JPG or PNG, up to 4 MB.">{(a) => <input {...a} type="file" accept="application/pdf,image/jpeg,image/png" className={FILE_INPUT} onChange={(e) => setFile(e.target.files?.[0] ?? null)} />}</Field>
      <label className="flex items-center gap-2 text-sm"><Checkbox checked={notify} onCheckedChange={(x) => setNotify(x === true)} />Send an app notification to the students of these classes</label>
    </FormDialog>
  );
}
