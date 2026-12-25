'use client';
import * as React from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { AlertTriangle, ChevronDown, ExternalLink, Pencil, Plus, Trash2 } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Field } from '@/components/ui/field';
import { Input, SearchInput, Textarea } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { EmptyState, ErrorState } from '@/components/ui/states';
import { FormDialog, run } from '@/features/exam/common';
import { Header } from '@/features/inventory/common';
import { ConfirmDelete } from '@/features/transport/master-screen';
import { useLive } from '@/hooks/use-live';
import { fetchChapters } from '@/services/lms';
import {
  addCorrective, deleteCorrective, deleteMistake, fetchMistakes, MATERIAL_FORMATS, PRIORITIES, saveMistake, setMistakeStatus,
  type CommonMistake, type Corrective,
} from '@/services/lms-misconceptions';
import { NONE, useScope } from '../common';

/** LMS + PAL > PAL > Common Mistakes: what students get wrong in a chapter, and the material that corrects it. */

const KEYS = ['lms-mistakes'];
const formatName = (v: string) => MATERIAL_FORMATS.find((f) => f.value === v)?.label ?? v;

interface MForm { id: number | null; standard: number; subject: number; chapter: string; tag: string; description: string; pattern: string; action: string; priority: string }
interface CForm { entry: CommonMistake; title: string; format: string; body: string; link: string; minutes: string }

export function MisconceptionsScreen() {
  const { ready } = useLive();
  const qc = useQueryClient();
  const sc = useScope('chapter', 'none');
  const [status, setStatus] = React.useState(NONE);
  const [text, setText] = React.useState('');
  const params = { standard_id: sc.standard, subject_id: sc.subject, chapter_id: sc.chapter, status: status === NONE ? undefined : status };
  const q = useQuery({ queryKey: ['live', 'lms-mistakes', params], queryFn: () => fetchMistakes(params), enabled: ready });
  const [open, setOpen] = React.useState<number | null>(null);
  const [form, setForm] = React.useState<MForm | null>(null);
  const [material, setMaterial] = React.useState<CForm | null>(null);
  const [saving, setSaving] = React.useState(false);
  const [removing, setRemoving] = React.useState<CommonMistake | null>(null);
  const [removingMaterial, setRemovingMaterial] = React.useState<{ entry: CommonMistake; item: Corrective } | null>(null);
  const chapters = useQuery({ queryKey: ['live', 'lms-chapters', form?.standard, form?.subject], queryFn: () => fetchChapters({ standard_id: form!.standard, subject_id: form!.subject }), enabled: ready && !!form });

  const find = text.trim().toLowerCase();
  const rows = (q.data ?? []).filter((r) => !find || `${r.tag} ${r.description} ${r.error_pattern ?? ''}`.toLowerCase().includes(find));
  const canAdd = !!sc.standard && !!sc.subject;

  const newEntry = () => setForm({ id: null, standard: sc.standard!, subject: sc.subject!, chapter: sc.chapter ? String(sc.chapter) : '', tag: '', description: '', pattern: '', action: '', priority: '2' });
  const openEdit = (r: CommonMistake) => setForm({ id: r.id, standard: r.standard_id, subject: r.subject_id, chapter: r.chapter_id ? String(r.chapter_id) : '', tag: r.tag, description: r.description, pattern: r.error_pattern ?? '', action: r.corrective_action ?? '', priority: String(r.priority_level) });

  return (
    <div className="space-y-4">
      <Header note="Mistakes students often make, with the material that puts each one right. Choose a semester and subject to add one." label="Add common mistake" onAdd={newEntry} disabled={!canAdd} />
      <div className="space-y-3">
        {sc.picker}
        <div className="flex flex-wrap items-end gap-3">
          <div className="w-44"><Field label="Status">{(a) => <Select {...a} value={status} onValueChange={setStatus} options={[{ value: NONE, label: 'All' }, { value: 'draft', label: 'Draft' }, { value: 'approved', label: 'Approved' }]} />}</Field></div>
          <SearchInput aria-label="Search common mistakes" placeholder="Search name or description" value={text} onChange={(e) => setText(e.target.value)} onClear={() => setText('')} className="min-w-0 flex-1 sm:max-w-sm" />
        </div>
      </div>

      {!ready || q.isLoading ? <div className="space-y-3"><Skeleton className="h-20" /><Skeleton className="h-20" /></div>
        : q.error ? <Card><ErrorState description={(q.error as Error).message} onRetry={() => q.refetch()} /></Card>
          : rows.length === 0 ? <Card><EmptyState icon={<AlertTriangle aria-hidden />} title="No common mistakes" description={find ? 'Try another search.' : 'Nothing has been recorded for this choice yet.'} /></Card>
            : (
              <ul className="space-y-3">
                {rows.map((r) => {
                  const isOpen = open === r.id;
                  const approved = r.quality_status === 'approved';
                  return (
                    <li key={r.id}>
                      <Card>
                        <button type="button" aria-expanded={isOpen} onClick={() => setOpen(isOpen ? null : r.id)} className="flex w-full items-start gap-3 p-4 text-left">
                          <ChevronDown className={`mt-0.5 size-4.5 shrink-0 text-text-secondary transition-transform ${isOpen ? '' : '-rotate-90'}`} aria-hidden />
                          <span className="min-w-0 flex-1">
                            <span className="block font-semibold text-navy">{r.tag}</span>
                            <span className="block text-sm text-text-secondary">{r.description}</span>
                            <span className="block text-support text-text-muted">{[r.standard, r.subject, r.chapter].filter(Boolean).join(' · ')} · {r.correctives.length} material</span>
                          </span>
                          <Badge variant="neutral">{PRIORITIES.find((p) => p.value === String(r.priority_level))?.label} priority</Badge>
                          <Badge variant={approved ? 'success' : 'warning'}>{approved ? 'Approved' : 'Draft'}</Badge>
                        </button>
                        {isOpen && (
                          <div className="space-y-4 border-t border-border p-4 text-sm">
                            {r.error_pattern && <div><h3 className="font-semibold text-navy">How it shows up</h3><p className="whitespace-pre-line text-text-secondary">{r.error_pattern}</p></div>}
                            {r.corrective_action && <div><h3 className="font-semibold text-navy">How to correct it</h3><p className="whitespace-pre-line text-text-secondary">{r.corrective_action}</p></div>}
                            <div className="space-y-2">
                              <div className="flex items-center justify-between gap-2">
                                <h3 className="font-semibold text-navy">Corrective material</h3>
                                <Button size="sm" variant="outline" onClick={() => setMaterial({ entry: r, title: '', format: 'text', body: '', link: '', minutes: '' })}><Plus aria-hidden />Add material</Button>
                              </div>
                              {r.correctives.length === 0 ? <p className="text-text-secondary">None yet. An entry can be approved once it has material.</p> : (
                                <ul className="divide-y divide-border rounded-control border border-border">
                                  {r.correctives.map((c) => (
                                    <li key={c.id} className="flex flex-wrap items-start gap-2 px-3 py-2">
                                      <span className="min-w-0 flex-1">
                                        <span className="font-medium text-navy">{c.title}</span>
                                        {c.body && <span className="block whitespace-pre-line text-text-secondary">{c.body}</span>}
                                        {c.media_url && <a href={c.media_url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-support font-semibold text-primary hover:underline"><ExternalLink className="size-3.5" aria-hidden />Open link</a>}
                                      </span>
                                      <Badge variant="info">{formatName(c.format)}</Badge>
                                      {c.minutes !== null && <span className="text-support text-text-muted">{c.minutes} min</span>}
                                      <Button size="icon-sm" variant="ghost" aria-label={`Delete ${c.title}`} onClick={() => setRemovingMaterial({ entry: r, item: c })}><Trash2 className="size-3.5 text-danger-fg" /></Button>
                                    </li>
                                  ))}
                                </ul>
                              )}
                            </div>
                            <div className="flex flex-wrap justify-end gap-2">
                              <Button size="sm" variant="ghost" onClick={() => openEdit(r)}><Pencil aria-hidden />Edit</Button>
                              <Button size="sm" variant="ghost" onClick={() => setRemoving(r)}><Trash2 className="text-danger-fg" aria-hidden />Delete</Button>
                              <Button size="sm" variant="outline" disabled={!approved && r.correctives.length === 0} onClick={() => run(() => setMistakeStatus(r.id, approved ? 'draft' : 'approved'), qc, KEYS, approved ? 'Moved back to draft' : 'Approved')}>{approved ? 'Move to draft' : 'Approve'}</Button>
                            </div>
                          </div>
                        )}
                      </Card>
                    </li>
                  );
                })}
              </ul>
            )}

      <FormDialog
        open={!!form} title={form?.id ? 'Edit common mistake' : 'Add common mistake'} size="lg" onClose={() => setForm(null)} saving={saving}
        onSubmit={async (e) => {
          e.preventDefault(); if (!form) return; setSaving(true);
          const body = { standard_id: form.standard, subject_id: form.subject, chapter_id: form.chapter ? Number(form.chapter) : null, tag: form.tag, description: form.description, error_pattern: form.pattern || null, corrective_action: form.action || null, priority_level: Number(form.priority) };
          const ok = await run(() => saveMistake(form.id, body), qc, KEYS, 'Saved');
          setSaving(false); if (ok) setForm(null);
        }}
      >
        {form && (
          <>
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Chapter">{(a) => <Select {...a} value={form.chapter || undefined} onValueChange={(v) => setForm({ ...form, chapter: v === NONE ? '' : v })} options={[{ value: NONE, label: 'Whole subject' }, ...(chapters.data ?? []).map((c) => ({ value: String(c.id), label: c.name }))]} placeholder="Whole subject" />}</Field>
              <Field label="Priority" required>{(a) => <Select {...a} value={form.priority} onValueChange={(v) => setForm({ ...form, priority: v })} options={PRIORITIES} />}</Field>
            </div>
            <Field label="Short name" required helper="For example: sign lost while moving a term.">{(a) => <Input {...a} required maxLength={96} value={form.tag} onChange={(e) => setForm({ ...form, tag: e.target.value })} />}</Field>
            <Field label="What goes wrong" required>{(a) => <Textarea {...a} rows={2} required maxLength={2000} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />}</Field>
            <Field label="How it shows up">{(a) => <Textarea {...a} rows={2} maxLength={2000} value={form.pattern} onChange={(e) => setForm({ ...form, pattern: e.target.value })} />}</Field>
            <Field label="How to correct it">{(a) => <Textarea {...a} rows={2} maxLength={2000} value={form.action} onChange={(e) => setForm({ ...form, action: e.target.value })} />}</Field>
          </>
        )}
      </FormDialog>

      <FormDialog
        open={!!material} title="Add corrective material" onClose={() => setMaterial(null)} saving={saving}
        onSubmit={async (e) => {
          e.preventDefault(); if (!material) return; setSaving(true);
          const body = { title: material.title, format: material.format, body: material.body || null, media_url: material.link || null, minutes: material.minutes ? Number(material.minutes) : null };
          const ok = await run(() => addCorrective(material.entry.id, body), qc, KEYS, 'Material added');
          setSaving(false); if (ok) setMaterial(null);
        }}
      >
        {material && (
          <>
            <p className="text-sm text-text-secondary">{material.entry.tag}</p>
            <Field label="Title" required>{(a) => <Input {...a} required maxLength={191} value={material.title} onChange={(e) => setMaterial({ ...material, title: e.target.value })} />}</Field>
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Kind" required>{(a) => <Select {...a} value={material.format} onValueChange={(v) => setMaterial({ ...material, format: v })} options={MATERIAL_FORMATS} />}</Field>
              <Field label="Minutes needed">{(a) => <Input {...a} type="number" min={1} max={600} value={material.minutes} onChange={(e) => setMaterial({ ...material, minutes: e.target.value })} />}</Field>
            </div>
            <Field label="Material" helper="Write it here, give a link, or both.">{(a) => <Textarea {...a} rows={3} maxLength={20000} required={!material.link} value={material.body} onChange={(e) => setMaterial({ ...material, body: e.target.value })} />}</Field>
            <Field label="Link">{(a) => <Input {...a} type="url" maxLength={2000} placeholder="https://" value={material.link} onChange={(e) => setMaterial({ ...material, link: e.target.value })} />}</Field>
          </>
        )}
      </FormDialog>

      <ConfirmDelete open={!!removing} noun="common mistake" onClose={() => setRemoving(null)} onConfirm={async () => { if (removing) await run(() => deleteMistake(removing.id), qc, KEYS, 'Deleted'); }} />
      <ConfirmDelete open={!!removingMaterial} noun="material" onClose={() => setRemovingMaterial(null)} onConfirm={async () => { if (removingMaterial) await run(() => deleteCorrective(removingMaterial.entry.id, removingMaterial.item.id), qc, KEYS, 'Deleted'); }} />
    </div>
  );
}
