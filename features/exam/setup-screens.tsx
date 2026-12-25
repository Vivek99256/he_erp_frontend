'use client';
import * as React from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { AcademicScopeSelects } from '@/components/filters/academic-scope-selects';
import { ConfirmDelete } from '@/features/transport/master-screen';
import { TableCard, THEAD, th } from '@/features/hrms/shared';
import { useLive } from '@/hooks/use-live';
import { fmtInt } from '@/lib/mock/gen';
import {
  addGradeMapping, addMaster, deleteGrade, deleteGradeMapping, deleteMaster, deleteScale, fetchGradeMapping, fetchGrades, fetchMasters, saveGrade, saveScale,
  updateGradeMapping, updateMaster, type ExamMaster, type GradeItem, type GradeMapping, type GradeScale,
} from '@/services/exam';
import { ALL, CheckList, FormDialog, Header, RowActions, run, SCOPE_ALL, useExamLookups, useExamScope } from './common';

// ───────────── exam types (Mid semester, Final, ...) ─────────────
export function ExamTypesScreen() {
  const qc = useQueryClient();
  const lk = useExamLookups();
  const { scope, setScope, covers } = useExamScope();
  const std = scope.standardId || ALL;
  const [term, setTerm] = React.useState(ALL);
  const list = useQuery({
    queryKey: ['live', 'exam-masters', std, term],
    queryFn: () => fetchMasters({ standard_id: std === ALL ? undefined : std, term_id: term === ALL ? 0 : term }),
    enabled: lk.ready,
  });
  const [editing, setEditing] = React.useState<ExamMaster | 'new' | null>(null);
  const [form, setForm] = React.useState({ title: '', weightage: '100', standard_ids: [] as number[], term_ids: [] as number[] });
  const [saving, setSaving] = React.useState(false);
  const [removing, setRemoving] = React.useState<ExamMaster | null>(null);
  // the server filters by semester; a section on its own is applied here
  const rows = (list.data ?? []).filter((r) => !scope.gradeId || covers(r.standard_id));
  const open = (m: ExamMaster | 'new') => {
    setEditing(m);
    setForm(m === 'new' ? { title: '', weightage: '100', standard_ids: [], term_ids: [] } : { title: m.title, weightage: String(m.weightage), standard_ids: [m.standard_id], term_ids: [m.term_id] });
  };
  const termOpts = [{ value: ALL, label: 'All terms' }, ...lk.terms.map((t) => ({ value: String(t.id), label: t.name }))];

  return (
    <div className="space-y-4">
      <Header note="Exam types such as Mid semester or Final. One entry is kept for each class and term." label="Add exam type" onAdd={() => open('new')} />
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <AcademicScopeSelects value={scope} onChange={setScope} showDivision={false} allLabels={SCOPE_ALL} />
        <Field label="Term">{(a) => <Select {...a} value={term} onValueChange={setTerm} options={termOpts} />}</Field>
      </div>
      <TableCard loading={!lk.ready || list.isLoading} error={list.error as Error | null} onRetry={() => list.refetch()} empty={rows.length === 0} emptyTitle="No exam types" emptyText="Add an exam type, then create its exam parts for each subject.">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[44rem] text-left text-sm tabular">
            <thead className={THEAD}><tr><th className={th}>Exam type</th><th className={th}>Class</th><th className={th}>Term</th><th className={`${th} text-right`}>Weightage</th><th className={`${th} text-right`}>Exam parts this year</th><th className={`${th} text-right`}>Actions</th></tr></thead>
            <tbody className="divide-y divide-border">
              {rows.map((r) => (
                <tr key={r.id} className="hover:bg-background/60">
                  <td className="px-4 py-2.5 font-medium text-navy">{r.title}</td>
                  <td className="px-4 py-2.5">{r.standard ?? '-'}</td>
                  <td className="px-4 py-2.5">{r.term ?? `Term ${r.term_id}`}</td>
                  <td className="px-4 py-2.5 text-right">{fmtInt(r.weightage)}</td>
                  <td className="px-4 py-2.5 text-right">{fmtInt(r.exams_this_year)}</td>
                  <td className="px-4 py-2.5 text-right"><RowActions noun="exam type" onEdit={() => open(r)} onDelete={() => setRemoving(r)} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </TableCard>
      <FormDialog
        open={!!editing} size={editing === 'new' ? 'md' : 'sm'} title={editing === 'new' ? 'Add exam type' : 'Edit exam type'} onClose={() => setEditing(null)} saving={saving}
        onSubmit={async (e) => {
          e.preventDefault(); setSaving(true);
          const weightage = form.weightage === '' ? '' : Number(form.weightage);
          const ok = editing === 'new'
            ? await run(() => addMaster({ title: form.title.trim(), weightage, standard_ids: form.standard_ids, term_ids: form.term_ids }), qc, ['exam-masters'], 'Saved')
            : await run(() => updateMaster((editing as ExamMaster).id, { title: form.title.trim(), weightage }), qc, ['exam-masters'], 'Saved');
          setSaving(false); if (ok) setEditing(null);
        }}
      >
        <Field label="Exam type" required>{(a) => <Input {...a} required maxLength={100} value={form.title} onChange={(e) => setForm((s) => ({ ...s, title: e.target.value }))} placeholder="Mid semester exam" />}</Field>
        <Field label="Weightage" helper="Share of this exam in the final result">{(a) => <Input {...a} type="number" min={0} max={1000} value={form.weightage} onChange={(e) => setForm((s) => ({ ...s, weightage: e.target.value }))} />}</Field>
        {editing === 'new' && (
          <>
            <CheckList label="Classes" items={lk.standards} selected={form.standard_ids} onChange={(standard_ids) => setForm((s) => ({ ...s, standard_ids }))} />
            <CheckList label="Terms" items={lk.terms} selected={form.term_ids} onChange={(term_ids) => setForm((s) => ({ ...s, term_ids }))} />
          </>
        )}
      </FormDialog>
      <ConfirmDelete open={!!removing} noun="exam type" onClose={() => setRemoving(null)} onConfirm={async () => { if (removing) await run(() => deleteMaster(removing.id), qc, ['exam-masters'], 'Deleted'); }} />
    </div>
  );
}

// ───────────── grade scales and grades ─────────────
const blankGrade = { title: '', breakoff: '', gp: '', comment: '' };

export function GradeMasterScreen() {
  const qc = useQueryClient();
  const { ready } = useLive();
  const list = useQuery({ queryKey: ['live', 'exam-grades'], queryFn: fetchGrades, enabled: ready });
  const [scaleEdit, setScaleEdit] = React.useState<GradeScale | 'new' | null>(null);
  const [scaleName, setScaleName] = React.useState('');
  const [gradeEdit, setGradeEdit] = React.useState<{ scale: GradeScale; item: GradeItem | null } | null>(null);
  const [gradeForm, setGradeForm] = React.useState(blankGrade);
  const [saving, setSaving] = React.useState(false);
  const [removingScale, setRemovingScale] = React.useState<GradeScale | null>(null);
  const [removingGrade, setRemovingGrade] = React.useState<GradeItem | null>(null);
  const scales = list.data ?? [];

  const openGrade = (scale: GradeScale, item: GradeItem | null) => {
    setGradeEdit({ scale, item });
    setGradeForm(item ? { title: item.title, breakoff: String(item.breakoff), gp: String(item.gp), comment: item.comment ?? '' } : blankGrade);
  };

  return (
    <div className="space-y-4">
      <Header note="A grade scale lists the grades and the lowest percentage for each. Grades are kept for each academic year." label="Add grade scale" onAdd={() => { setScaleEdit('new'); setScaleName(''); }} />
      {list.isLoading || !ready ? <TableCard loading error={null} empty={false} emptyTitle="" emptyText=""><span /></TableCard> : list.error ? (
        <TableCard loading={false} error={list.error as Error} onRetry={() => list.refetch()} empty={false} emptyTitle="" emptyText=""><span /></TableCard>
      ) : scales.length === 0 ? (
        <TableCard loading={false} empty emptyTitle="No grade scales" emptyText="Add a scale such as Grade map, then add its grades."><span /></TableCard>
      ) : scales.map((sc) => (
        <Card key={sc.id} className="overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border px-4 py-3">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-section text-navy">{sc.name}</h3>
              <Badge variant="neutral">{sc.classes === 0 ? 'Not used by any class' : `${fmtInt(sc.classes)} ${sc.classes === 1 ? 'class' : 'classes'}`}</Badge>
            </div>
            <div className="flex gap-1">
              <Button size="sm" variant="outline" onClick={() => openGrade(sc, null)}><Plus className="size-3.5" />Add grade</Button>
              <Button size="sm" variant="ghost" aria-label="Rename grade scale" onClick={() => { setScaleEdit(sc); setScaleName(sc.name); }}><Pencil className="size-3.5" /></Button>
              <Button size="sm" variant="ghost" aria-label="Delete grade scale" onClick={() => setRemovingScale(sc)}><Trash2 className="size-3.5 text-danger-fg" /></Button>
            </div>
          </div>
          {sc.items.length === 0 ? (
            <p className="px-4 py-6 text-sm text-text-secondary">
              No grades for this academic year yet.{sc.items_all_years > 0 && ` ${fmtInt(sc.items_all_years)} grades exist for other years.`}
            </p>
          ) : (
            <table className="w-full text-left text-sm tabular">
              <thead className={THEAD}><tr><th className={th}>Grade</th><th className={`${th} text-right`}>From (%)</th><th className={`${th} text-right`}>Grade point</th><th className={th}>Remark</th><th className={`${th} text-right`}>Actions</th></tr></thead>
              <tbody className="divide-y divide-border">
                {[...sc.items].sort((a, b) => b.breakoff - a.breakoff).map((g) => (
                  <tr key={g.id} className="hover:bg-background/60">
                    <td className="px-4 py-2.5 font-medium text-navy">{g.title}</td>
                    <td className="px-4 py-2.5 text-right">{g.breakoff}</td>
                    <td className="px-4 py-2.5 text-right">{g.gp}</td>
                    <td className="px-4 py-2.5 text-text-secondary">{g.comment || '-'}</td>
                    <td className="px-4 py-2.5 text-right"><RowActions noun="grade" onEdit={() => openGrade(sc, g)} onDelete={() => setRemovingGrade(g)} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </Card>
      ))}

      <FormDialog
        open={!!scaleEdit} title={scaleEdit === 'new' ? 'Add grade scale' : 'Rename grade scale'} onClose={() => setScaleEdit(null)} saving={saving}
        onSubmit={async (e) => {
          e.preventDefault(); setSaving(true);
          const ok = await run(() => saveScale(scaleEdit && scaleEdit !== 'new' ? scaleEdit.id : null, scaleName.trim()), qc, ['exam-grades'], 'Saved');
          setSaving(false); if (ok) setScaleEdit(null);
        }}
      >
        <Field label="Scale name" required>{(a) => <Input {...a} required maxLength={100} value={scaleName} onChange={(e) => setScaleName(e.target.value)} placeholder="10 point scale" />}</Field>
      </FormDialog>

      <FormDialog
        open={!!gradeEdit} title={gradeEdit?.item ? 'Edit grade' : `Add grade to ${gradeEdit?.scale.name ?? ''}`} onClose={() => setGradeEdit(null)} saving={saving}
        onSubmit={async (e) => {
          e.preventDefault(); if (!gradeEdit) return; setSaving(true);
          const ok = await run(() => saveGrade(gradeEdit.scale.id, gradeEdit.item?.id ?? null, { title: gradeForm.title.trim(), breakoff: Number(gradeForm.breakoff), gp: Number(gradeForm.gp), comment: gradeForm.comment.trim() }), qc, ['exam-grades'], 'Saved');
          setSaving(false); if (ok) setGradeEdit(null);
        }}
      >
        <div className="grid gap-3 sm:grid-cols-3">
          <Field label="Grade" required>{(a) => <Input {...a} required maxLength={50} value={gradeForm.title} onChange={(e) => setGradeForm((s) => ({ ...s, title: e.target.value }))} placeholder="A+" />}</Field>
          <Field label="From (%)" required helper="Lowest percentage, 0 to 100">{(a) => <Input {...a} required type="number" min={0} max={100} step={1} value={gradeForm.breakoff} onChange={(e) => setGradeForm((s) => ({ ...s, breakoff: e.target.value }))} />}</Field>
          <Field label="Grade point" required>{(a) => <Input {...a} required type="number" min={0} max={100} step="0.01" value={gradeForm.gp} onChange={(e) => setGradeForm((s) => ({ ...s, gp: e.target.value }))} />}</Field>
        </div>
        <Field label="Remark">{(a) => <Input {...a} maxLength={255} value={gradeForm.comment} onChange={(e) => setGradeForm((s) => ({ ...s, comment: e.target.value }))} placeholder="Outstanding" />}</Field>
      </FormDialog>

      <ConfirmDelete open={!!removingScale} noun="grade scale" onClose={() => setRemovingScale(null)} onConfirm={async () => { if (removingScale) await run(() => deleteScale(removingScale.id), qc, ['exam-grades', 'exam-mapping'], 'Deleted'); }} />
      <ConfirmDelete open={!!removingGrade} noun="grade" onClose={() => setRemovingGrade(null)} onConfirm={async () => { if (removingGrade) await run(() => deleteGrade(removingGrade.id), qc, ['exam-grades'], 'Deleted'); }} />
    </div>
  );
}

// ───────────── which scale each class uses ─────────────
export function GradeMappingScreen() {
  const qc = useQueryClient();
  const lk = useExamLookups();
  const map = useQuery({ queryKey: ['live', 'exam-mapping'], queryFn: fetchGradeMapping, enabled: lk.ready });
  const scalesQ = useQuery({ queryKey: ['live', 'exam-grades'], queryFn: fetchGrades, enabled: lk.ready });
  const [editing, setEditing] = React.useState<{ scaleId: number; locked: boolean } | null>(null);
  const [picked, setPicked] = React.useState<number[]>([]);
  const [scaleId, setScaleId] = React.useState('');
  const [saving, setSaving] = React.useState(false);
  const [removing, setRemoving] = React.useState<GradeMapping | null>(null);
  const rows = map.data ?? [];
  const mappedScaleIds = new Set(rows.map((r) => r.scale_id));
  const free = (scalesQ.data ?? []).filter((s) => !mappedScaleIds.has(s.id));

  const openEdit = (m: GradeMapping) => { setEditing({ scaleId: m.scale_id, locked: true }); setPicked(m.standards.map((s) => s.id)); setScaleId(String(m.scale_id)); };
  const openNew = () => { setEditing({ scaleId: 0, locked: false }); setPicked([]); setScaleId(''); };

  return (
    <div className="space-y-4">
      <Header note="Choose the grade scale each class is graded on. A class can use only one scale." label="Map a scale" onAdd={openNew} disabled={free.length === 0} />
      {free.length === 0 && rows.length > 0 && <Alert variant="info" title="Every grade scale is already mapped">Edit a mapping below, or add a new grade scale first.</Alert>}
      <TableCard loading={!lk.ready || map.isLoading} error={map.error as Error | null} onRetry={() => map.refetch()} empty={rows.length === 0} emptyTitle="No classes mapped" emptyText="Map a grade scale to the classes that use it.">
        <table className="w-full text-left text-sm">
          <thead className={THEAD}><tr><th className={th}>Grade scale</th><th className={th}>Classes</th><th className={`${th} text-right`}>Actions</th></tr></thead>
          <tbody className="divide-y divide-border">
            {rows.map((r) => (
              <tr key={r.scale_id} className="align-top hover:bg-background/60">
                <td className="px-4 py-2.5 font-medium text-navy">{r.scale}</td>
                <td className="px-4 py-2.5"><div className="flex flex-wrap gap-1.5">{r.standards.map((s) => <Badge key={s.id} variant="neutral">{s.name}</Badge>)}</div></td>
                <td className="px-4 py-2.5 text-right"><RowActions noun="mapping" onEdit={() => openEdit(r)} onDelete={() => setRemoving(r)} /></td>
              </tr>
            ))}
          </tbody>
        </table>
      </TableCard>
      <FormDialog
        open={!!editing} size="md" title={editing?.locked ? 'Edit class mapping' : 'Map a grade scale'} onClose={() => setEditing(null)} saving={saving}
        onSubmit={async (e) => {
          e.preventDefault(); if (!editing) return; setSaving(true);
          const id = Number(scaleId);
          const ok = await run(() => (editing.locked ? updateGradeMapping(id, picked) : addGradeMapping(id, picked)), qc, ['exam-mapping', 'exam-grades'], 'Saved');
          setSaving(false); if (ok) setEditing(null);
        }}
      >
        <Field label="Grade scale" required>
          {(a) => <Select {...a} value={scaleId || undefined} disabled={editing?.locked} onValueChange={setScaleId} placeholder="Choose a scale"
            options={(editing?.locked ? (scalesQ.data ?? []) : free).map((s) => ({ value: String(s.id), label: s.name }))} />}
        </Field>
        <CheckList label="Classes" items={lk.standards} selected={picked} onChange={setPicked} />
      </FormDialog>
      <ConfirmDelete open={!!removing} noun="mapping" onClose={() => setRemoving(null)} onConfirm={async () => { if (removing) await run(() => deleteGradeMapping(removing.scale_id), qc, ['exam-mapping', 'exam-grades'], 'Deleted'); }} />
    </div>
  );
}
