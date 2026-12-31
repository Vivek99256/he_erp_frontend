'use client';
import * as React from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ExternalLink, Plus, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { ErrorState } from '@/components/ui/states';
import { Loading } from '@/features/finance/deposit/common';
import { ConfirmDelete } from '@/features/transport/master-screen';
import { useLive } from '@/hooks/use-live';
import { addNaacDocument, addNaacStandard, deleteNaacUpload, fetchNaacMetric, removeNaacDocument, removeNaacStandard, saveNaacDocument, saveNaacMetric, type NaacDocument, type NaacMetric } from '@/services/admin-naac';
import { toast } from '@/stores/toast-store';
import { saveFailed, type Errors } from './common';
import { HtmlEditor } from './html-editor';

export const AVAILABILITY = [{ value: 'yes', label: 'Yes' }, { value: 'no', label: 'No' }, { value: 'inprocess', label: 'In process' }];
const SCORES = ['0', '1', '2', '3', '4'].map((v) => ({ value: v, label: v }));
const EXTENSIONS = '.pdf,.doc,.docx,.xls,.xlsx,.jpg,.jpeg,.png';
const MAX = 8 * 1048576;

const base64 = (file: File) => new Promise<string>((resolve, reject) => {
  const r = new FileReader();
  r.onload = () => resolve(String(r.result).split(',')[1] ?? '');
  r.onerror = () => reject(new Error('The file could not be read'));
  r.readAsDataURL(file);
});

/** Score, write-up and documents of one criterion. */
export function NaacMetricEditor({ id, onRemoved }: { id: number; onRemoved: () => void }) {
  const { ready, institute_id } = useLive();
  const q = useQuery({ queryKey: ['live', 'naac-metric', institute_id, id], queryFn: () => fetchNaacMetric(id), enabled: ready, staleTime: 0, gcTime: 0, retry: false, refetchOnWindowFocus: false });
  if (!ready || q.isLoading) return <Loading />;
  if (q.error || !q.data) return <ErrorState description={(q.error as Error)?.message ?? 'Could not load'} onRetry={() => q.refetch()} />;
  return <Editor key={`${q.data.id}:${institute_id}`} metric={q.data} onRemoved={onRemoved} />;
}

function useNaacRefresh() {
  const qc = useQueryClient();
  return () => ['naac-metric', 'naac-tree', 'naac-score', 'naac-report'].forEach((k) => qc.invalidateQueries({ queryKey: ['live', k] }));
}

function Editor({ metric, onRemoved }: { metric: NaacMetric; onRemoved: () => void }) {
  const refresh = useNaacRefresh();
  const [details, setDetails] = React.useState(metric.details);
  const [score, setScore] = React.useState(metric.score === null ? '' : String(metric.score));
  const [errors, setErrors] = React.useState<Errors>({});
  const [saving, setSaving] = React.useState(false);
  const dirty = details !== metric.details || score !== (metric.score === null ? '' : String(metric.score));

  const save = async () => {
    setSaving(true);
    setErrors({});
    const body: { details?: string; score?: number } = {};
    if (details !== metric.details) body.details = details;
    if (score !== '') body.score = Number(score);
    try { toast.success('Saved', (await saveNaacMetric(metric.id, body)).message); refresh(); } catch (err) { saveFailed(err, setErrors); } finally { setSaving(false); }
  };

  return (
    <div className="space-y-4">
      <Card className="space-y-3 p-4">
        <div>
          {metric.path.length > 0 && <p className="text-support text-text-secondary">{metric.path.join(' › ')}</p>}
          <h3 className="text-section text-navy">{metric.title}</h3>
          {metric.description && !metric.path.includes(metric.description) && <p className="mt-1 whitespace-pre-line text-sm text-text-secondary">{metric.description}</p>}
        </div>
        <div className="w-32">
          <Field label="Score (0-4)" error={errors.score}>{(a) => <Select {...a} value={score} onValueChange={setScore} placeholder="Not set" options={SCORES} />}</Field>
        </div>
        <div className="space-y-1.5">
          <p className="text-sm font-medium text-foreground">Write-up</p>
          <HtmlEditor label="Write-up" value={details} onChange={setDetails} />
          {errors.details && <p role="alert" className="text-support text-danger-fg">{errors.details}</p>}
        </div>
        <div className="flex justify-end"><Button onClick={save} loading={saving} disabled={!dirty}>Save write-up and score</Button></div>
      </Card>
      <Documents metric={metric} />
      <Standards metric={metric} onRemoved={onRemoved} />
    </div>
  );
}

/** Adds a standard under this one (the criteria list ships with metrics for Criterion I only). */
function Standards({ metric, onRemoved }: { metric: NaacMetric; onRemoved: () => void }) {
  const refresh = useNaacRefresh();
  const qc = useQueryClient();
  const [title, setTitle] = React.useState('');
  const [description, setDescription] = React.useState('');
  const [errors, setErrors] = React.useState<Errors>({});
  const [adding, setAdding] = React.useState(false);
  const [confirm, setConfirm] = React.useState(false);
  const add = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) { setErrors({ title: 'Enter the title.' }); return; }
    setAdding(true);
    setErrors({});
    try { toast.success('Added', (await addNaacStandard(metric.id, { title: title.trim(), description: description.trim() })).message); setTitle(''); setDescription(''); refresh(); } catch (err) { saveFailed(err, setErrors, 'Not added'); } finally { setAdding(false); }
  };
  if (metric.level >= 4 && !metric.own) return null;

  return (
    <Card className="space-y-3 p-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h4 className="text-sm font-semibold text-navy">Standards under this one</h4>
          <p className="text-support text-text-secondary">A standard you add here is seen by your institute only.</p>
        </div>
        {metric.own && <Button size="sm" variant="ghost" onClick={() => setConfirm(true)}><Trash2 className="size-3.5 text-danger-fg" />Delete this standard</Button>}
      </div>
      {metric.level < 4 && (
        <form onSubmit={add} className="flex flex-wrap items-end gap-2">
          <div className="w-48"><Field label="Title" error={errors.title}>{(a) => <Input {...a} maxLength={255} value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. 2.1.1 QnM" />}</Field></div>
          <div className="min-w-56 flex-1"><Field label="Description" error={errors.description}>{(a) => <Input {...a} maxLength={10000} value={description} onChange={(e) => setDescription(e.target.value)} />}</Field></div>
          <Button type="submit" variant="outline" loading={adding}><Plus className="size-3.5" />Add standard</Button>
        </form>
      )}
      <ConfirmDelete open={confirm} noun="standard" onClose={() => setConfirm(false)} onConfirm={async () => {
        try {
          toast.success('Deleted', (await removeNaacStandard(metric.id)).message);
          onRemoved();
          ['naac-tree', 'naac-score', 'naac-report'].forEach((k) => qc.invalidateQueries({ queryKey: ['live', k] }));
        } catch (err) { toast.error('Not deleted', (err as Error).message); }
      }} />
    </Card>
  );
}

function Documents({ metric }: { metric: NaacMetric }) {
  const refresh = useNaacRefresh();
  const [title, setTitle] = React.useState('');
  const [errors, setErrors] = React.useState<Errors>({});
  const [adding, setAdding] = React.useState(false);
  const add = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) { setErrors({ title: 'Enter the document name.' }); return; }
    setAdding(true);
    setErrors({});
    try { toast.success('Added', (await addNaacDocument(metric.id, title.trim())).message); setTitle(''); refresh(); } catch (err) { saveFailed(err, setErrors, 'Not added'); } finally { setAdding(false); }
  };

  return (
    <Card className="space-y-3 p-4">
      <div>
        <h4 className="text-sm font-semibold text-navy">Documents</h4>
        <p className="text-support text-text-secondary">PDF, Word, Excel, JPG or PNG, up to 8 MB each.</p>
      </div>
      {metric.documents.length === 0 ? <p className="text-sm text-text-secondary">No documents are listed for this criterion.</p> : (
        <ul className="divide-y divide-border rounded-control border border-border">
          {metric.documents.map((d) => <DocumentRow key={d.id} menu={metric.id} doc={d} />)}
        </ul>
      )}
      <form onSubmit={add} className="flex flex-wrap items-end gap-2">
        <div className="min-w-56 flex-1"><Field label="Add a document to the list" error={errors.title}>{(a) => <Input {...a} maxLength={500} value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Document name" />}</Field></div>
        <Button type="submit" variant="outline" loading={adding}><Plus className="size-3.5" />Add</Button>
      </form>
    </Card>
  );
}

function DocumentRow({ menu, doc }: { menu: number; doc: NaacDocument }) {
  const refresh = useNaacRefresh();
  const [availability, setAvailability] = React.useState(doc.availability);
  const [file, setFile] = React.useState<File | null>(null);
  const [errors, setErrors] = React.useState<Errors>({});
  const [saving, setSaving] = React.useState(false);
  const [confirm, setConfirm] = React.useState<'entry' | 'title' | null>(null);
  const input = React.useRef<HTMLInputElement>(null);
  React.useEffect(() => { setAvailability(doc.availability); }, [doc.availability]);
  const dirty = availability !== doc.availability || !!file;

  const save = async () => {
    const bad: Errors = {};
    if (!availability) bad.availability = 'Choose the availability.';
    if (file && file.size > MAX) bad.file = 'The file is larger than 8 MB.';
    setErrors(bad);
    if (Object.keys(bad).length) return;
    setSaving(true);
    try {
      const upload = file ? { file: { file_name: file.name, content: await base64(file) } } : {};
      toast.success('Saved', (await saveNaacDocument(menu, doc.id, { availability, ...upload })).message);
      setFile(null);
      if (input.current) input.current.value = '';
      refresh();
    } catch (err) { saveFailed(err, setErrors); } finally { setSaving(false); }
  };

  return (
    <li className="space-y-2 p-3">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <p className="min-w-0 flex-1 break-words text-sm font-medium">{doc.title}</p>
        {doc.url && <a href={doc.url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-support font-medium text-primary hover:underline"><ExternalLink className="size-3.5" />View file</a>}
      </div>
      <div className="flex flex-wrap items-end gap-2">
        <div className="w-40"><Field error={errors.availability}>{(a) => <Select {...a} aria-label={`Availability of ${doc.title}`} value={availability} onValueChange={setAvailability} placeholder="Availability" options={AVAILABILITY} />}</Field></div>
        <div className="min-w-56 flex-1">
          <input ref={input} type="file" accept={EXTENSIONS} aria-label={`File for ${doc.title}`} onChange={(e) => setFile(e.target.files?.[0] ?? null)}
            className="block w-full text-sm file:mr-3 file:rounded-control file:border file:border-border file:bg-surface file:px-3 file:py-1.5 file:text-sm file:text-foreground" />
          {errors.file && <p role="alert" className="mt-1 text-support text-danger-fg">{errors.file}</p>}
        </div>
        <Button size="sm" onClick={save} loading={saving} disabled={!dirty}>Save</Button>
        {doc.upload_id && <Button size="sm" variant="ghost" onClick={() => setConfirm('entry')}><Trash2 className="size-3.5 text-danger-fg" />Delete entry</Button>}
        {!doc.upload_id && doc.own && <Button size="sm" variant="ghost" onClick={() => setConfirm('title')}><Trash2 className="size-3.5 text-danger-fg" />Remove from list</Button>}
      </div>
      <ConfirmDelete open={!!confirm} noun={confirm === 'title' ? 'document name' : 'document entry'} onClose={() => setConfirm(null)} onConfirm={async () => {
        try {
          const res = confirm === 'title' ? await removeNaacDocument(menu, doc.id) : await deleteNaacUpload(menu, doc.upload_id!);
          toast.success('Deleted', res.message);
          refresh();
        } catch (err) { toast.error('Not deleted', (err as Error).message); }
      }} />
    </li>
  );
}
