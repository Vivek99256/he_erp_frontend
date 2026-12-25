'use client';
import * as React from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Plus, Trash2 } from 'lucide-react';
import { AcademicScopeSelects, type AcademicScopeValue } from '@/components/filters/academic-scope-selects';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { ConfirmDelete } from '@/features/transport/master-screen';
import { TableCard, THEAD, th } from '@/features/hrms/shared';
import { fmtDate, fmtInt } from '@/lib/mock/gen';
import { addExamParts, deleteExamPart, fetchExamParts, fetchExamSubjects, fetchMasters, fetchOutcomes, updateExamPart, type ExamPart } from '@/services/exam';
import { ALL, FormDialog, Header, RowActions, run, SCOPE_ALL, SCOPE_CHOOSE, useExamLookups, useExamScope, useHeaderTerm } from './common';

interface PartForm { title: string; points: string; cutoff: string; exam_date: string; co_id: string }
const blankPart = (): PartForm => ({ title: '', points: '', cutoff: '', exam_date: '', co_id: ALL });
const num = (v: string) => (v === '' ? '' : Number(v));

/** Subjects of a class, as Select options. */
function useSubjects(std: string) {
  const q = useQuery({ queryKey: ['live', 'exam-subjects', std], queryFn: () => fetchExamSubjects(Number(std)), enabled: std !== ALL && std !== '' });
  return q.data ?? [];
}

export function ExamCreationScreen() {
  const qc = useQueryClient();
  const lk = useExamLookups();
  const [term, setTerm] = useHeaderTerm(ALL);
  const pick = useExamScope();
  const addPick = useExamScope();
  const std = pick.scope.standardId || ALL;
  const [subject, setSubject] = React.useState(ALL);
  const [master, setMaster] = React.useState(ALL);
  React.useEffect(() => { setSubject(ALL); setMaster(ALL); }, [std]);
  const subjects = useSubjects(std);
  const masters = useQuery({ queryKey: ['live', 'exam-masters', std, term], queryFn: () => fetchMasters({ standard_id: std, term_id: term === ALL ? 0 : term }), enabled: lk.ready && std !== ALL });
  const list = useQuery({
    queryKey: ['live', 'exam-parts', term, std, subject, master],
    queryFn: () => fetchExamParts({ term_id: term === ALL ? 0 : term, standard_id: std === ALL ? undefined : std, subject_id: subject === ALL ? undefined : subject, exam_master_id: master === ALL ? undefined : master }),
    enabled: lk.ready,
  });
  const rows = (list.data?.data ?? []).filter((r) => pick.covers(r.standard_id));

  // add
  const [adding, setAdding] = React.useState(false);
  const [af, setAf] = React.useState({ term: '', std: '', master: '', subject: '' });
  const [parts, setParts] = React.useState<PartForm[]>([blankPart()]);
  const addSubjects = useSubjects(af.std || ALL);
  const addMasters = useQuery({ queryKey: ['live', 'exam-masters', af.std, af.term], queryFn: () => fetchMasters({ standard_id: af.std, term_id: af.term }), enabled: adding && !!af.std && !!af.term });
  const addOutcomes = useQuery({ queryKey: ['live', 'exam-outcomes', af.std, af.subject], queryFn: () => fetchOutcomes(Number(af.std), Number(af.subject)), enabled: adding && !!af.std && !!af.subject });

  // edit / delete
  const [editing, setEditing] = React.useState<ExamPart | null>(null);
  const [ef, setEf] = React.useState({ title: '', points: '', cutoff: '', exam_date: '', co_id: ALL, sort_order: '', report: true });
  const editOutcomes = useQuery({ queryKey: ['live', 'exam-outcomes', editing?.standard_id, editing?.subject_id], queryFn: () => fetchOutcomes(editing!.standard_id, editing!.subject_id), enabled: !!editing });
  const [removing, setRemoving] = React.useState<ExamPart | null>(null);
  const [saving, setSaving] = React.useState(false);

  const termOpts = [{ value: ALL, label: 'All terms' }, ...lk.terms.map((t) => ({ value: String(t.id), label: t.name }))];
  const outcomeOpts = (o: { id: number; title: string; short_code: string | null }[] | undefined) => [{ value: ALL, label: 'None' }, ...(o ?? []).map((x) => ({ value: String(x.id), label: `${x.short_code ? `${x.short_code} - ` : ''}${x.title}`.slice(0, 80) }))];

  const openAdd = () => {
    setAf({ term: term !== ALL ? term : lk.terms[0] ? String(lk.terms[0].id) : '', std: std !== ALL ? std : '', master: master !== ALL ? master : '', subject: subject !== ALL ? subject : '' });
    addPick.setScope(pick.scope); setParts([blankPart()]); setAdding(true);
  };
  const setPart = (i: number, patch: Partial<PartForm>) => setParts((p) => p.map((x, j) => (j === i ? { ...x, ...patch } : x)));
  const openEdit = (r: ExamPart) => {
    setEditing(r);
    setEf({ title: r.title, points: String(r.points), cutoff: r.cutoff == null ? '' : String(r.cutoff), exam_date: r.exam_date ?? '', co_id: r.co_id ? String(r.co_id) : ALL, sort_order: String(r.sort_order ?? ''), report: r.report_card_status === 'Y' });
  };

  return (
    <div className="space-y-4">
      <Header note="Create the marks columns (for example Written, Practical, Viva) for each subject under an exam type." label="Create exam parts" onAdd={openAdd} />
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        <Field label="Term">{(a) => <Select {...a} value={term} onValueChange={(v) => { setTerm(v); setMaster(ALL); }} options={termOpts} />}</Field>
        <AcademicScopeSelects value={pick.scope} onChange={pick.setScope} showDivision={false} allLabels={SCOPE_ALL} />
        <Field label="Subject" helper={std === ALL ? 'Choose a semester first' : undefined}>
          {(a) => <Select {...a} value={subject} disabled={std === ALL} onValueChange={setSubject} options={[{ value: ALL, label: 'All subjects' }, ...subjects.map((s) => ({ value: String(s.id), label: s.name }))]} />}
        </Field>
        <Field label="Exam type" helper={std === ALL ? 'Choose a semester first' : undefined}>
          {(a) => <Select {...a} value={master} disabled={std === ALL} onValueChange={setMaster} options={[{ value: ALL, label: 'All exam types' }, ...(masters.data ?? []).map((m) => ({ value: String(m.id), label: m.title }))]} />}
        </Field>
      </div>
      {list.data?.meta.truncated && <Alert variant="warning" title="Showing the first 2,000 rows">Narrow the filters to see the rest.</Alert>}
      <TableCard loading={!lk.ready || list.isLoading} error={list.error as Error | null} onRetry={() => list.refetch()} empty={rows.length === 0} emptyTitle="No exam parts" emptyText="Create exam parts for a semester, subject and exam type, or change the filters.">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[56rem] text-left text-sm tabular">
            <thead className={THEAD}><tr>
              <th className={th}>Semester</th><th className={th}>Subject</th><th className={th}>Exam type</th><th className={th}>Part</th><th className={`${th} text-right`}>Marks</th><th className={`${th} text-right`}>Cut-off</th>
              <th className={th}>Date</th><th className={th}>Course outcome</th><th className={`${th} text-right`}>Marks entered</th><th className={`${th} text-right`}>Actions</th>
            </tr></thead>
            <tbody className="divide-y divide-border">
              {rows.map((r) => (
                <tr key={r.id} className="hover:bg-background/60">
                  <td className="px-4 py-2.5">{r.standard}</td>
                  <td className="px-4 py-2.5">{r.subject ?? '-'}</td>
                  <td className="px-4 py-2.5">{r.exam ?? '-'}{r.term ? <span className="text-text-secondary"> · {r.term}</span> : null}</td>
                  <td className="px-4 py-2.5 font-medium text-navy">{r.title}</td>
                  <td className="px-4 py-2.5 text-right">{fmtInt(r.points)}</td>
                  <td className="px-4 py-2.5 text-right">{r.cutoff ?? '-'}</td>
                  <td className="whitespace-nowrap px-4 py-2.5">{r.exam_date ? fmtDate(r.exam_date) : "-"}</td>
                  <td className="max-w-[16rem] truncate px-4 py-2.5 text-text-secondary" title={r.outcome ?? undefined}>{r.outcome ?? '-'}</td>
                  <td className="px-4 py-2.5 text-right">{fmtInt(r.marks_entered)}</td>
                  <td className="px-4 py-2.5 text-right"><RowActions noun="exam part" onEdit={() => openEdit(r)} onDelete={() => setRemoving(r)} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </TableCard>

      <FormDialog
        open={adding} size="lg" title="Create exam parts" onClose={() => setAdding(false)} saving={saving}
        onSubmit={async (e) => {
          e.preventDefault(); setSaving(true);
          const ok = await run(() => addExamParts({
            term_id: Number(af.term), exam_master_id: Number(af.master), standard_id: Number(af.std), subject_id: Number(af.subject),
            parts: parts.map((p, i) => ({ title: p.title.trim(), points: num(p.points), sort_order: i + 1, cutoff: p.cutoff === '' ? null : Number(p.cutoff), exam_date: p.exam_date || undefined, co_id: p.co_id === ALL ? null : Number(p.co_id) })),
          }), qc, ['exam-parts', 'exam-masters'], 'Saved');
          setSaving(false); if (ok) setAdding(false);
        }}
      >
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Term" required>{(a) => <Select {...a} value={af.term || undefined} placeholder="Choose a term" onValueChange={(v) => setAf((s) => ({ ...s, term: v, master: '' }))} options={lk.terms.map((t) => ({ value: String(t.id), label: t.name }))} />}</Field>
          <AcademicScopeSelects
            value={addPick.scope} showDivision={false} required={{ standard: true }} allLabels={SCOPE_CHOOSE}
            onChange={(next: AcademicScopeValue) => { addPick.setScope(next); if (next.standardId !== af.std) setAf((s) => ({ ...s, std: next.standardId, master: '', subject: '' })); }}
          />
          <Field label="Exam type" required helper={af.std && af.term && addMasters.data?.length === 0 ? 'No exam type for this semester and term. Add one under Exam type master.' : undefined}>
            {(a) => <Select {...a} value={af.master || undefined} placeholder="Choose an exam type" disabled={!af.std || !af.term} onValueChange={(v) => setAf((s) => ({ ...s, master: v }))} options={(addMasters.data ?? []).map((m) => ({ value: String(m.id), label: m.title }))} />}
          </Field>
          <Field label="Subject" required>{(a) => <Select {...a} value={af.subject || undefined} placeholder="Choose a subject" disabled={!af.std} onValueChange={(v) => { setAf((s) => ({ ...s, subject: v })); setParts((p) => p.map((x) => ({ ...x, co_id: ALL }))); }} options={addSubjects.map((s) => ({ value: String(s.id), label: s.name }))} />}</Field>
        </div>
        <div className="space-y-2">
          <p className="text-sm font-medium text-foreground">Exam parts</p>
          {parts.map((p, i) => (
            <div key={i} className="grid items-end gap-2 rounded-control border border-border p-3 sm:grid-cols-12">
              <Field label="Part" required className="sm:col-span-4">{(a) => <Input {...a} required maxLength={100} value={p.title} onChange={(e) => setPart(i, { title: e.target.value })} placeholder="Written" />}</Field>
              <Field label="Marks" required className="sm:col-span-2">{(a) => <Input {...a} required type="number" min={1} max={1000} value={p.points} onChange={(e) => setPart(i, { points: e.target.value })} />}</Field>
              <Field label="Cut-off" className="sm:col-span-2">{(a) => <Input {...a} type="number" min={0} max={1000} value={p.cutoff} onChange={(e) => setPart(i, { cutoff: e.target.value })} />}</Field>
              <Field label="Exam date" className="sm:col-span-3">{(a) => <Input {...a} type="date" value={p.exam_date} onChange={(e) => setPart(i, { exam_date: e.target.value })} />}</Field>
              <Button type="button" variant="ghost" size="icon" aria-label="Remove part" disabled={parts.length === 1} onClick={() => setParts((x) => x.filter((_, j) => j !== i))}><Trash2 className="size-4 text-danger-fg" /></Button>
              {(addOutcomes.data?.length ?? 0) > 0 && (
                <Field label="Course outcome" className="sm:col-span-12">{(a) => <Select {...a} value={p.co_id} onValueChange={(v) => setPart(i, { co_id: v })} options={outcomeOpts(addOutcomes.data)} />}</Field>
              )}
            </div>
          ))}
          <Button type="button" variant="outline" size="sm" onClick={() => setParts((p) => [...p, blankPart()])}><Plus className="size-3.5" />Add another part</Button>
        </div>
      </FormDialog>

      <FormDialog
        open={!!editing} size="md" title="Edit exam part" onClose={() => setEditing(null)} saving={saving}
        onSubmit={async (e) => {
          e.preventDefault(); if (!editing) return; setSaving(true);
          const ok = await run(() => updateExamPart(editing.id, {
            title: ef.title.trim(), points: num(ef.points), cutoff: num(ef.cutoff) === '' ? null : num(ef.cutoff), exam_date: ef.exam_date || null, co_id: ef.co_id === ALL ? null : Number(ef.co_id),
            sort_order: num(ef.sort_order) === '' ? 0 : num(ef.sort_order), report_card_status: ef.report ? 'Y' : 'N', marks_type: editing.marks_type, medium: editing.medium, is_remedial: !!editing.is_remedial, app_disp_status: editing.app_disp_status,
          }), qc, ['exam-parts'], 'Saved');
          setSaving(false); if (ok) setEditing(null);
        }}
      >
        <p className="text-support text-text-secondary">{editing?.standard} · {editing?.subject} · {editing?.exam}</p>
        <Field label="Part" required>{(a) => <Input {...a} required maxLength={100} value={ef.title} onChange={(e) => setEf((s) => ({ ...s, title: e.target.value }))} />}</Field>
        <div className="grid gap-3 sm:grid-cols-3">
          <Field label="Marks" required helper={editing && editing.marks_entered > 0 ? `Cannot go below the highest mark entered` : undefined}>{(a) => <Input {...a} required type="number" min={1} max={1000} value={ef.points} onChange={(e) => setEf((s) => ({ ...s, points: e.target.value }))} />}</Field>
          <Field label="Cut-off">{(a) => <Input {...a} type="number" min={0} max={1000} value={ef.cutoff} onChange={(e) => setEf((s) => ({ ...s, cutoff: e.target.value }))} />}</Field>
          <Field label="Order">{(a) => <Input {...a} type="number" min={0} max={9999} value={ef.sort_order} onChange={(e) => setEf((s) => ({ ...s, sort_order: e.target.value }))} />}</Field>
        </div>
        <Field label="Exam date">{(a) => <Input {...a} type="date" value={ef.exam_date} onChange={(e) => setEf((s) => ({ ...s, exam_date: e.target.value }))} />}</Field>
        {(editOutcomes.data?.length ?? 0) > 0 && <Field label="Course outcome">{(a) => <Select {...a} value={ef.co_id} onValueChange={(v) => setEf((s) => ({ ...s, co_id: v }))} options={outcomeOpts(editOutcomes.data)} />}</Field>}
        <label className="flex items-center gap-2 text-sm"><Checkbox checked={ef.report} onCheckedChange={(v) => setEf((s) => ({ ...s, report: v === true }))} />Show in report card</label>
      </FormDialog>

      <ConfirmDelete open={!!removing} noun="exam part" onClose={() => setRemoving(null)} onConfirm={async () => { if (removing) await run(() => deleteExamPart(removing.id), qc, ['exam-parts', 'exam-masters'], 'Deleted'); }} />
    </div>
  );
}
