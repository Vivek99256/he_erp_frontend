'use client';
import * as React from 'react';
import { useQuery } from '@tanstack/react-query';
import { ChevronDown, Plus, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { Field } from '@/components/ui/field';
import { Input, Textarea } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { ErrorState } from '@/components/ui/states';
import { fetchCompetency, KINDS, saveCompetency, type CompetencyDetail, type CompetencyOptions, type Kind } from '@/services/competency';
import { toast } from '@/stores/toast-store';
import { cn } from '@/lib/utils';

const NONE = 'none';
/** Used until the institute's own level names have loaded. */
export const LEVEL_NAMES = ['Awareness', 'Working Knowledge', 'Applied Expertise', 'Advanced Practice', 'Strategic Leadership'];
export const kindLabel = (k: string) => k.charAt(0).toUpperCase() + k.slice(1);
export const EVIDENCE: { key: string; label: string; placeholder?: string; help?: string }[] = [
  { key: 'business_link', label: 'Business link', placeholder: 'https://…' },
  { key: 'learning_resources', label: 'Learning resources', placeholder: 'Courses, guides, internal material' },
  { key: 'assessment_method', label: 'Assessment method', placeholder: 'e.g. Observation + MCQ' },
  { key: 'certifications', label: 'Certifications and qualifications' },
  { key: 'experience_projects', label: 'Experience and projects' },
  { key: 'sop_link', label: 'SOP and practice link' },
  { key: 'related_competencies', label: 'Related competencies', help: 'Comma separated.' },
  { key: 'tags', label: 'Tags', help: 'Comma separated.' },
];

interface Props { id: number | null; options?: CompetencyOptions; onClose: () => void; onSaved: () => void }

/** Add or edit a competency. Editing waits for the stored record so nothing is overwritten with blanks. */
export function CompetencyDialog({ id, options, onClose, onSaved }: Props) {
  const record = useQuery({ queryKey: ['live', 'competency', id], queryFn: () => fetchCompetency(id as number), enabled: id !== null, gcTime: 0 });
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent size="lg" title={id ? 'Edit competency' : 'Add competency'} description={id ? 'Update this competency, its framework and its capability items.' : 'Add a competency to the library.'}>
        {id === null ? <CompetencyForm id={null} options={options} onClose={onClose} onSaved={onSaved} />
          : record.isError ? <ErrorState description={(record.error as Error).message} onRetry={() => record.refetch()} />
          : !record.data ? <Skeleton className="h-64 w-full" />
          : <CompetencyForm id={id} record={record.data} options={options} onClose={onClose} onSaved={onSaved} />}
      </DialogContent>
    </Dialog>
  );
}

function CompetencyForm({ id, record, options, onClose, onSaved }: Props & { record?: CompetencyDetail }) {
  const [name, setName] = React.useState(record?.name ?? '');
  const [framework, setFramework] = React.useState(record?.framework_id ? String(record.framework_id) : NONE);
  const [description, setDescription] = React.useState(record?.description ?? '');
  const [details, setDetails] = React.useState<Record<string, string>>(() => Object.fromEntries(Object.entries(record?.details ?? {}).map(([k, v]) => [k, v ?? ''])));
  const [items, setItems] = React.useState(() => (record?.items ?? []).map((i) => ({ kasba_type: i.kasba_type, item_label: i.item_label ?? '', weight: String(Number(i.weight)) })));
  const [levels, setLevels] = React.useState(() => LEVEL_NAMES.map((_, i) => ({ level: i + 1, descriptor: record?.levels[i]?.descriptor ?? '', indicators: record?.levels[i]?.indicators ?? '' })));
  const [open, setOpen] = React.useState({ evidence: Boolean(record && EVIDENCE.some((f) => record.details[f.key])), levels: false });
  const [error, setError] = React.useState('');
  const [saving, setSaving] = React.useState(false);

  const setDetail = (key: string, value: string) => setDetails((d) => ({ ...d, [key]: value }));
  const setItem = (i: number, patch: Partial<(typeof items)[number]>) => setItems((list) => list.map((it, n) => (n === i ? { ...it, ...patch } : it)));
  const setLevel = (i: number, patch: Partial<(typeof levels)[number]>) => setLevels((list) => list.map((l, n) => (n === i ? { ...l, ...patch } : l)));
  const kinds = [...new Set(items.map((i) => kindLabel(i.kasba_type)))].join(' · ');
  const levelNames = options?.level_names ?? LEVEL_NAMES;
  const departments = [...new Set([...(options?.departments ?? []), ...(details.department ? [details.department] : [])])];

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return setError('Competency name is required.');
    if (items.some((i) => !i.item_label.trim())) return setError('Name every capability item, or remove the empty one.');
    setError(''); setSaving(true);
    try {
      const res = await saveCompetency(id, {
        name, description, framework_id: framework === NONE ? null : Number(framework), details,
        items: items.map((i) => ({ kasba_type: i.kasba_type, item_label: i.item_label, weight: i.weight === '' ? 1 : Number(i.weight) })), levels,
      });
      toast.success('Saved', res.message); onSaved(); onClose();
    } catch (err) {
      setError((err as Error).message);
    } finally { setSaving(false); }
  };

  const section = (key: 'evidence' | 'levels', title: string, help: string, body: React.ReactNode) => (
    <div className="rounded-card border border-border">
      <button type="button" aria-expanded={open[key]} onClick={() => setOpen((o) => ({ ...o, [key]: !o[key] }))} className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left">
        <span><span className="block text-sm font-semibold text-navy">{title}</span><span className="block text-support text-text-secondary">{help}</span></span>
        <ChevronDown className={cn('size-4 text-text-secondary transition-transform', open[key] && 'rotate-180')} />
      </button>
      {open[key] && <div className="border-t border-border p-4">{body}</div>}
    </div>
  );

  return (
    <form onSubmit={submit} noValidate className="space-y-4">
      <Field label="Competency name" required>{(a) => <Input {...a} value={name} maxLength={191} onChange={(e) => setName(e.target.value)} placeholder="Enter name" />}</Field>
      <Field label="Framework" helper={options && options.frameworks.length === 0 ? 'No frameworks yet. They are created under Frameworks & Requirements.' : 'A competency is filed under a framework.'}>
        {(a) => <Select {...a} value={framework} onValueChange={setFramework} options={[{ value: NONE, label: 'No framework' }, ...(options?.frameworks ?? []).map((f) => ({ value: String(f.id), label: f.name }))]} />}
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Kinds of requirement">{(a) => <Input {...a} readOnly value={kinds} placeholder="Set by the items below" />}</Field>
        <Field label="Department">{(a) => <Select {...a} value={details.department || NONE} onValueChange={(v) => setDetail('department', v === NONE ? '' : v)} options={[{ value: NONE, label: 'Select department' }, ...departments.map((d) => ({ value: d, label: d }))]} />}</Field>
      </div>
      <Field label="Proficiency scale note" helper="Optional. A short note on the scale this competency uses.">
        {(a) => <Input {...a} value={details.proficiency_scale ?? ''} maxLength={255} onChange={(e) => setDetail('proficiency_scale', e.target.value)} placeholder="e.g. 1-5 level scale" />}
      </Field>
      <Field label="Description">{(a) => <Textarea {...a} value={description} onChange={(e) => setDescription(e.target.value)} placeholder="What this competency covers" />}</Field>

      {section('evidence', 'Evidence and resources', 'Learning material, assessment method, certifications.', (
        <div className="grid gap-4 sm:grid-cols-2">
          {EVIDENCE.map((f) => <Field key={f.key} label={f.label} helper={f.help}>{(a) => <Input {...a} value={details[f.key] ?? ''} maxLength={2000} placeholder={f.placeholder} onChange={(e) => setDetail(f.key, e.target.value)} />}</Field>)}
        </div>
      ))}

      <div className="space-y-3 rounded-card border border-border bg-background p-4">
        <div className="flex items-start justify-between gap-3">
          <div><h4 className="text-sm font-semibold text-navy">Capability items</h4><p className="text-support text-text-secondary">What this competency is made of. People are rated on these, so a competency with none cannot be measured.</p></div>
          <Button type="button" size="sm" variant="outline" onClick={() => setItems((l) => [...l, { kasba_type: 'skill' as Kind, item_label: '', weight: '1' }])}><Plus className="size-3.5" />Add item</Button>
        </div>
        {items.map((it, i) => (
          <div key={i} className="flex flex-wrap items-center gap-2">
            <Select aria-label="Kind of item" className="w-36" value={it.kasba_type} onValueChange={(v) => setItem(i, { kasba_type: v as Kind })} options={KINDS.map((k) => ({ value: k, label: kindLabel(k) }))} />
            <Input aria-label="Item name" className="min-w-48 flex-1" value={it.item_label} maxLength={191} placeholder="Name of the item" onChange={(e) => setItem(i, { item_label: e.target.value })} />
            <Input aria-label="Weight" className="w-20" type="number" min={0} max={100} step="0.5" value={it.weight} onChange={(e) => setItem(i, { weight: e.target.value })} />
            <Button type="button" size="icon-sm" variant="ghost" aria-label="Remove item" onClick={() => setItems((l) => l.filter((_, n) => n !== i))}><Trash2 className="size-3.5 text-danger-fg" /></Button>
          </div>
        ))}
      </div>

      {section('levels', 'What each level looks like', 'A level left empty keeps the standard wording.', (
        <div className="space-y-4">
          {levels.map((l, i) => (
            <div key={l.level} className="grid gap-3 sm:grid-cols-2">
              <Field label={`Level ${l.level} · ${levelNames[i]}`}>{(a) => <Textarea {...a} value={l.descriptor} placeholder="What this level means" onChange={(e) => setLevel(i, { descriptor: e.target.value })} />}</Field>
              <Field label="Indicators">{(a) => <Textarea {...a} value={l.indicators} placeholder="What you would see" onChange={(e) => setLevel(i, { indicators: e.target.value })} />}</Field>
            </div>
          ))}
        </div>
      ))}

      {error && <p role="alert" className="text-sm font-medium text-danger-fg">{error}</p>}
      <div className="flex justify-end gap-2 border-t border-border pt-4">
        <Button type="button" variant="outline" onClick={onClose} disabled={saving}>Cancel</Button>
        <Button type="submit" loading={saving}>{id ? 'Save changes' : 'Create'}</Button>
      </div>
    </form>
  );
}
