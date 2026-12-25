'use client';
import * as React from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Copy, Eye, Pencil, Plus, Printer, Ruler, Trash2, X } from 'lucide-react';
import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { Field } from '@/components/ui/field';
import { Input, Textarea } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { EmptyState, ErrorState } from '@/components/ui/states';
import { FormDialog, run } from '@/features/exam/common';
import { Header, THEAD, th } from '@/features/inventory/common';
import { ConfirmDelete } from '@/features/transport/master-screen';
import { useLive } from '@/hooks/use-live';
import { fetchChapters } from '@/services/lms';
import {
  cloneBlueprint, deleteBlueprint, fetchBlueprints, saveBlueprint,
  type Blueprint, type BlueprintDefinition, type BlueprintRow, type BlueprintSection,
} from '@/services/lms-blueprints';
import { NONE, useScope } from './common';

/** Question Paper > Blueprints: the design of a paper, settled before any question is chosen. */

const KEYS = ['lms-blueprints'];
const uid = (p: string) => `${p}-${Math.random().toString(36).slice(2, 10)}`;
const round = (n: number) => Math.round(n * 100) / 100;
const num = (v: string) => Math.max(0, Number(v) || 0);
const rowMarks = (r: BlueprintRow) => round(r.count * Math.max(1, r.subparts) * r.marks_each);
const newRow = (): BlueprintRow => ({ id: uid('row'), question_type: 'mcq', label: '', question_numbers: '', count: 1, subparts: 0, marks_each: 1, total_marks: 1, note: '' });
const newSection = (i: number): BlueprintSection => ({ id: uid('section'), name: `Section ${String.fromCharCode(65 + (i % 26))}`, note: '', rows: [newRow()] });
const emptyDefinition = (): BlueprintDefinition => ({
  version: 1, sections: [newSection(0)], content_weightage: [], competency_distribution: [],
  difficulty_distribution: { easy: 0, average: 0, difficult: 0 }, internal_choice_pct: 0, notes: '',
});
const sectionMarks = (d: BlueprintDefinition) => round(d.sections.reduce((t, s) => t + s.rows.reduce((a, r) => a + r.total_marks, 0), 0));

interface Form { id: number | null; standard: number; subject: number; name: string; description: string; type: string; marks: string; minutes: string; status: string; def: BlueprintDefinition }

function Remove({ label, onClick, disabled }: { label: string; onClick: () => void; disabled?: boolean }) {
  return <Button type="button" variant="ghost" size="icon-sm" aria-label={label} disabled={disabled} onClick={onClick}><X aria-hidden className="h-4 w-4" /></Button>;
}
function Cell({ label, children, className = '' }: { label: string; children: React.ReactNode; className?: string }) {
  return <label className={`block min-w-0 text-support text-subtle ${className}`}>{label}<span className="mt-0.5 block">{children}</span></label>;
}

export function AssessmentBlueprints() {
  const { ready } = useLive();
  const qc = useQueryClient();
  const sc = useScope('subject', 'none');
  const params = { standard_id: sc.standard, subject_id: sc.subject };
  const q = useQuery({ queryKey: ['live', 'lms-blueprints', params], queryFn: () => fetchBlueprints(params), enabled: ready });
  const [form, setForm] = React.useState<Form | null>(null);
  const [viewing, setViewing] = React.useState<Blueprint | null>(null);
  const [removing, setRemoving] = React.useState<Blueprint | null>(null);
  const [saving, setSaving] = React.useState(false);
  const chapters = useQuery({ queryKey: ['live', 'lms-chapters', form?.standard, form?.subject], queryFn: () => fetchChapters({ standard_id: form!.standard, subject_id: form!.subject }), enabled: ready && !!form });

  const types = q.data?.meta.question_types ?? {};
  const typeOptions = Object.entries(types).map(([value, label]) => ({ value, label }));
  const rows = q.data?.data ?? [];

  const def = (patch: Partial<BlueprintDefinition>) => setForm((f) => f && ({ ...f, def: { ...f.def, ...patch } }));
  const section = (i: number, patch: Partial<BlueprintSection>) => form && def({ sections: form.def.sections.map((s, n) => (n === i ? { ...s, ...patch } : s)) });
  // The printed total follows count x parts x marks until someone types a different figure.
  const row = (i: number, j: number, patch: Partial<BlueprintRow>) => form && section(i, {
    rows: form.def.sections[i].rows.map((r, n) => {
      if (n !== j) return r;
      const next = { ...r, ...patch };
      return 'total_marks' in patch || r.total_marks !== rowMarks(r) ? next : { ...next, total_marks: rowMarks(next) };
    }),
  });

  const openNew = () => setForm({ id: null, standard: sc.standard!, subject: sc.subject!, name: '', description: '', type: NONE, marks: '', minutes: '', status: 'Draft', def: emptyDefinition() });
  const openEdit = (b: Blueprint) => setForm({
    id: b.id, standard: b.standard_id, subject: b.subject_id, name: b.name, description: b.description ?? '', type: b.assessment_type ?? NONE,
    marks: String(b.total_marks), minutes: b.duration_minutes ? String(b.duration_minutes) : '', status: b.status, def: b.definition,
  });

  const difficulty = form ? round(form.def.difficulty_distribution.easy + form.def.difficulty_distribution.average + form.def.difficulty_distribution.difficult) : 0;
  const chapterMarks = form ? round(form.def.content_weightage.reduce((t, c) => t + c.marks, 0)) : 0;

  return (
    <div className="space-y-4">
      <Header note="Plan a paper before choosing its questions: sections, question types, marks by chapter and difficulty. Choose a semester and subject to add one." label="Add blueprint" onAdd={openNew} disabled={!sc.standard || !sc.subject} />
      {sc.picker}

      {!ready || q.isLoading ? <div className="space-y-3"><Skeleton className="h-24" /><Skeleton className="h-24" /></div>
        : q.error ? <Card><ErrorState description={(q.error as Error).message} onRetry={() => q.refetch()} /></Card>
          : rows.length === 0 ? <Card><EmptyState icon={<Ruler aria-hidden />} title="No blueprints" description="Nothing has been designed for this choice yet." /></Card>
            : (
              <ul className="space-y-3">
                {rows.map((b) => (
                  <li key={b.id}>
                    <Card className="space-y-2 p-4">
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2"><h3 className="break-words font-semibold">{b.name}</h3><Badge variant={b.status === 'Active' ? 'success' : b.status === 'Draft' ? 'warning' : 'neutral'}>{b.status}</Badge></div>
                          <p className="text-support text-subtle">{[b.standard, b.subject, b.assessment_type, `${b.total_marks} marks`, b.duration_minutes ? `${b.duration_minutes} min` : null].filter(Boolean).join(' · ')}</p>
                        </div>
                        <div className="flex gap-1">
                          <Button size="sm" variant="outline" aria-label={`View ${b.name}`} onClick={() => setViewing(b)}><Eye aria-hidden className="h-4 w-4" /></Button>
                          <Button size="sm" variant="outline" aria-label={`Copy ${b.name}`} onClick={() => run(() => cloneBlueprint(b.id), qc, KEYS, 'Copied')}><Copy aria-hidden className="h-4 w-4" /></Button>
                          <Button size="sm" variant="outline" aria-label={`Edit ${b.name}`} onClick={() => openEdit(b)}><Pencil aria-hidden className="h-4 w-4" /></Button>
                          <Button size="sm" variant="outline" aria-label={`Delete ${b.name}`} onClick={() => setRemoving(b)}><Trash2 aria-hidden className="h-4 w-4" /></Button>
                        </div>
                      </div>
                      {b.warnings.length > 0 && <p className="text-support text-warning-fg">{b.warnings.join(' ')}</p>}
                    </Card>
                  </li>
                ))}
              </ul>
            )}

      <FormDialog
        open={!!form} title={form?.id ? 'Edit blueprint' : 'Add blueprint'} size="lg" onClose={() => setForm(null)} saving={saving}
        onSubmit={async (e) => {
          e.preventDefault();
          if (!form) return;
          setSaving(true);
          const body = {
            standard_id: form.standard, subject_id: form.subject, name: form.name, description: form.description || null, assessment_type: form.type === NONE ? null : form.type,
            total_marks: Number(form.marks || 0), duration_minutes: form.minutes ? Number(form.minutes) : null, status: form.status, definition: form.def,
          };
          const ok = await run(() => saveBlueprint(form.id, body), qc, KEYS, 'Saved');
          setSaving(false);
          if (ok) setForm(null);
        }}
      >
        {form && (
          <>
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Name" required className="sm:col-span-2">{(a) => <Input {...a} required maxLength={191} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />}</Field>
              <Field label="Assessment">{(a) => <Select {...a} value={form.type} onValueChange={(v) => setForm({ ...form, type: v })} options={[{ value: NONE, label: 'Not set' }, ...(q.data?.meta.assessment_types ?? []).map((t) => ({ value: t, label: t }))]} />}</Field>
              <Field label="Status">{(a) => <Select {...a} value={form.status} onValueChange={(v) => setForm({ ...form, status: v })} options={(q.data?.meta.statuses ?? ['Draft']).map((t) => ({ value: t, label: t }))} />}</Field>
              <Field label="Total marks" required>{(a) => <Input {...a} required type="number" min={0} max={9999} step="0.5" value={form.marks} onChange={(e) => setForm({ ...form, marks: e.target.value })} />}</Field>
              <Field label="Duration (minutes)">{(a) => <Input {...a} type="number" min={1} max={1440} value={form.minutes} onChange={(e) => setForm({ ...form, minutes: e.target.value })} />}</Field>
              <Field label="Description" className="sm:col-span-2">{(a) => <Textarea {...a} rows={2} maxLength={500} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />}</Field>
            </div>

            <fieldset className="space-y-3">
              <legend className="text-sm font-medium">Sections <span className="font-normal text-subtle">· {sectionMarks(form.def)} of {Number(form.marks || 0)} marks</span></legend>
              {form.def.sections.map((s, i) => (
                <div key={s.id} className="space-y-2 rounded-control border border-border p-3">
                  <div className="flex items-end gap-2">
                    <Cell label="Section name" className="flex-1"><Input maxLength={120} value={s.name} onChange={(e) => section(i, { name: e.target.value })} /></Cell>
                    <Remove label={`Remove ${s.name || 'section'}`} disabled={form.def.sections.length === 1} onClick={() => def({ sections: form.def.sections.filter((_, n) => n !== i) })} />
                  </div>
                  {s.rows.map((r, j) => (
                    <div key={r.id} className="grid grid-cols-2 items-end gap-2 border-t border-border pt-2 sm:grid-cols-[minmax(0,2fr)_repeat(4,minmax(0,1fr))_auto]">
                      <Cell label="Question type" className="col-span-2 sm:col-span-1"><Select aria-label="Question type" value={r.question_type} onValueChange={(v) => row(i, j, { question_type: v })} options={typeOptions} /></Cell>
                      <Cell label="Questions"><Input type="number" min={0} value={r.count} onChange={(e) => row(i, j, { count: Math.floor(num(e.target.value)) })} /></Cell>
                      <Cell label="Sub-parts"><Input type="number" min={0} value={r.subparts} onChange={(e) => row(i, j, { subparts: Math.floor(num(e.target.value)) })} /></Cell>
                      <Cell label="Marks each"><Input type="number" min={0} step="0.5" value={r.marks_each} onChange={(e) => row(i, j, { marks_each: num(e.target.value) })} /></Cell>
                      <Cell label="Total"><Input type="number" min={0} step="0.5" value={r.total_marks} onChange={(e) => row(i, j, { total_marks: num(e.target.value) })} /></Cell>
                      <Remove label="Remove row" disabled={s.rows.length === 1} onClick={() => section(i, { rows: s.rows.filter((_, n) => n !== j) })} />
                    </div>
                  ))}
                  <Button type="button" size="sm" variant="ghost" onClick={() => section(i, { rows: [...s.rows, newRow()] })}><Plus aria-hidden className="h-4 w-4" /> Add question type</Button>
                </div>
              ))}
              <Button type="button" size="sm" variant="outline" onClick={() => def({ sections: [...form.def.sections, newSection(form.def.sections.length)] })}><Plus aria-hidden className="h-4 w-4" /> Add section</Button>
            </fieldset>

            <fieldset className="space-y-2">
              <legend className="text-sm font-medium">Marks by chapter <span className="font-normal text-subtle">· {chapterMarks} marks</span></legend>
              {form.def.content_weightage.map((c, i) => (
                <div key={c.id} className="flex items-end gap-2">
                  <Cell label="Chapter or area" className="flex-1"><Input maxLength={191} value={c.name} onChange={(e) => def({ content_weightage: form.def.content_weightage.map((x, n) => (n === i ? { ...x, name: e.target.value, chapter_id: null } : x)) })} /></Cell>
                  <Cell label="Marks" className="w-24"><Input type="number" min={0} step="0.5" value={c.marks} onChange={(e) => def({ content_weightage: form.def.content_weightage.map((x, n) => (n === i ? { ...x, marks: num(e.target.value) } : x)) })} /></Cell>
                  <Remove label={`Remove ${c.name || 'chapter'}`} onClick={() => def({ content_weightage: form.def.content_weightage.filter((_, n) => n !== i) })} />
                </div>
              ))}
              <div className="flex flex-wrap items-center gap-2">
                {!!chapters.data?.length && (
                  <div className="w-64"><Select key={form.def.content_weightage.length} aria-label="Add a chapter" value={undefined} placeholder="Add a chapter" onValueChange={(v) => {
                    const picked = chapters.data!.find((c) => String(c.id) === v);
                    if (picked) def({ content_weightage: [...form.def.content_weightage, { id: uid('area'), name: picked.name, chapter_id: picked.id, marks: 0, weight_pct: 0, note: '' }] });
                  }} options={chapters.data.filter((c) => !form.def.content_weightage.some((x) => x.chapter_id === c.id)).map((c) => ({ value: String(c.id), label: c.name }))} /></div>
                )}
                <Button type="button" size="sm" variant="ghost" onClick={() => def({ content_weightage: [...form.def.content_weightage, { id: uid('area'), name: '', chapter_id: null, marks: 0, weight_pct: 0, note: '' }] })}><Plus aria-hidden className="h-4 w-4" /> Add other area</Button>
              </div>
            </fieldset>

            <fieldset className="space-y-2">
              <legend className="text-sm font-medium">Competencies <span className="font-normal text-subtle">· share of marks for each kind of thinking</span></legend>
              {form.def.competency_distribution.map((c, i) => (
                <div key={c.id} className="flex items-end gap-2">
                  <Cell label="Competency" className="flex-1"><Input maxLength={191} value={c.label} onChange={(e) => def({ competency_distribution: form.def.competency_distribution.map((x, n) => (n === i ? { ...x, label: e.target.value } : x)) })} /></Cell>
                  <Cell label="Share (%)" className="w-24"><Input type="number" min={0} max={100} value={c.weight_pct} onChange={(e) => def({ competency_distribution: form.def.competency_distribution.map((x, n) => (n === i ? { ...x, weight_pct: num(e.target.value) } : x)) })} /></Cell>
                  <Remove label={`Remove ${c.label || 'competency'}`} onClick={() => def({ competency_distribution: form.def.competency_distribution.filter((_, n) => n !== i) })} />
                </div>
              ))}
              <Button type="button" size="sm" variant="ghost" onClick={() => def({ competency_distribution: [...form.def.competency_distribution, { id: uid('competency'), code: '', label: '', weight_pct: 0 }] })}><Plus aria-hidden className="h-4 w-4" /> Add competency</Button>
            </fieldset>

            <fieldset className="space-y-2">
              <legend className="text-sm font-medium">Difficulty <span className="font-normal text-subtle">· {difficulty}%</span></legend>
              <div className="grid gap-2 sm:grid-cols-4">
                {(['easy', 'average', 'difficult'] as const).map((k) => (
                  <Cell key={k} label={`${k[0].toUpperCase()}${k.slice(1)} (%)`}><Input type="number" min={0} max={100} value={form.def.difficulty_distribution[k]} onChange={(e) => def({ difficulty_distribution: { ...form.def.difficulty_distribution, [k]: num(e.target.value) } })} /></Cell>
                ))}
                <Cell label="Internal choice (%)"><Input type="number" min={0} max={100} value={form.def.internal_choice_pct} onChange={(e) => def({ internal_choice_pct: num(e.target.value) })} /></Cell>
              </div>
            </fieldset>
            <Field label="Notes">{(a) => <Textarea {...a} rows={2} maxLength={2000} value={form.def.notes} onChange={(e) => def({ notes: e.target.value })} />}</Field>
          </>
        )}
      </FormDialog>

      <Dialog open={!!viewing} onOpenChange={(o) => { if (!o) setViewing(null); }}>
        {viewing && (
          <DialogContent size="lg" title={viewing.name} description={[viewing.standard, viewing.subject, viewing.assessment_type].filter(Boolean).join(' · ')}
            footer={<><Button variant="outline" onClick={() => setViewing(null)}>Close</Button><Button onClick={() => window.print()}><Printer aria-hidden />Print</Button></>}>
            <Sheet b={viewing} types={types} />
          </DialogContent>
        )}
      </Dialog>
      <ConfirmDelete open={!!removing} noun="blueprint" onClose={() => setRemoving(null)} onConfirm={async () => { if (removing) await run(() => deleteBlueprint(removing.id), qc, KEYS, 'Deleted'); }} />
    </div>
  );
}

function Table({ head, rows }: { head: string[]; rows: React.ReactNode[][] }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-left text-sm">
        <thead className={THEAD}><tr>{head.map((h) => <th key={h} className={th}>{h}</th>)}</tr></thead>
        <tbody className="divide-y divide-border">{rows.map((r, i) => <tr key={i}>{r.map((c, j) => <td key={j} className="px-4 py-2 align-top">{c}</td>)}</tr>)}</tbody>
      </table>
    </div>
  );
}

function Sheet({ b, types }: { b: Blueprint; types: Record<string, string> }) {
  const d = b.definition;
  const diff = d.difficulty_distribution;
  return (
    <div className="space-y-4">
      <p className="text-sm">Total marks: <strong>{b.total_marks}</strong>{b.duration_minutes ? ` · Time: ${b.duration_minutes} minutes` : ''}{d.internal_choice_pct ? ` · Internal choice: ${d.internal_choice_pct}%` : ''}</p>
      {b.description && <p className="text-sm text-subtle">{b.description}</p>}
      {d.sections.map((s) => (
        <div key={s.id}>
          <h3 className="mb-1 font-semibold">{s.name}</h3>
          <Table head={['Question type', 'Questions', 'Sub-parts', 'Marks each', 'Marks']} rows={s.rows.map((r) => [r.label || types[r.question_type] || r.question_type, r.count, r.subparts || '—', r.marks_each, r.total_marks])} />
        </div>
      ))}
      {d.content_weightage.length > 0 && <div><h3 className="mb-1 font-semibold">Marks by chapter</h3><Table head={['Chapter or area', 'Marks']} rows={d.content_weightage.map((c) => [c.name, c.marks])} /></div>}
      {d.competency_distribution.length > 0 && <div><h3 className="mb-1 font-semibold">Competencies</h3><Table head={['Competency', 'Share']} rows={d.competency_distribution.map((c) => [c.label, `${c.weight_pct}%`])} /></div>}
      {(diff.easy || diff.average || diff.difficult) > 0 && <p className="text-sm">Difficulty: easy {diff.easy}%, average {diff.average}%, difficult {diff.difficult}%</p>}
      {d.notes && <p className="whitespace-pre-line text-sm text-subtle">{d.notes}</p>}
      {b.warnings.length > 0 && <Alert variant="warning" className="no-print">{b.warnings.join(' ')}</Alert>}
    </div>
  );
}
