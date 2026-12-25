'use client';
import * as React from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import { AcademicScopeSelects, type AcademicScopeValue } from '@/components/filters/academic-scope-selects';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Combobox } from '@/components/ui/combobox';
import { Field } from '@/components/ui/field';
import { EmptyState, ErrorState } from '@/components/ui/states';
import { useAcademicLookups } from '@/hooks/use-academic-lookups';
import { useLive } from '@/hooks/use-live';
import { LiveError } from '@/lib/api/live';
import { deleteClassTeacher, fetchClassTeachers, saveClassTeacher, type ClassTeacherRow } from '@/services/academic-masters';
import { toast } from '@/stores/toast-store';
import { ConfirmDelete } from '@/features/transport/master-screen';
import { FormDialog } from '@/features/exam/common';
import { HEAD, Loading, TABLE, TD, TH } from '@/features/finance/deposit/common';
import { SCOPE_ALL, SCOPE_PICK, useHeaderScope, useMasterLookups } from './common';

/** Assign Class Lecturer: one lecturer in charge of each semester + division for the year. */
export function ClassTeachersScreen() {
  const qc = useQueryClient();
  const { ready, institute_id, syear, term_id } = useLive();
  const lk = useAcademicLookups();
  const [scope, setScope] = useHeaderScope();
  const [editing, setEditing] = React.useState<ClassTeacherRow | 'new' | null>(null);
  const [removing, setRemoving] = React.useState<ClassTeacherRow | null>(null);
  const list = useQuery({ queryKey: ['live', 'am-class-teachers', institute_id, syear, term_id], queryFn: fetchClassTeachers, enabled: ready, staleTime: 0, retry: false });
  const refresh = () => qc.invalidateQueries({ queryKey: ['live', 'am-class-teachers'] });
  if (!ready || lk.isLoading || list.isLoading) return <Loading />;
  if (list.error || !list.data || !lk.data) return <ErrorState description={((list.error ?? lk.error) as Error)?.message ?? 'Could not load'} onRetry={() => { list.refetch(); lk.refetch(); }} />;
  const rows = list.data.filter((r) => (!scope.gradeId || String(r.grade_id) === scope.gradeId) && (!scope.standardId || String(r.standard_id) === scope.standardId) && (!scope.divisionId || String(r.division_id) === scope.divisionId));
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="grid gap-3 sm:grid-cols-3"><AcademicScopeSelects value={scope} onChange={setScope} allLabels={SCOPE_ALL} /></div>
        <Button onClick={() => setEditing('new')}><Plus className="size-3.5" />Assign lecturer</Button>
      </div>
      {rows.length === 0 ? <Card><EmptyState title={scope.gradeId || scope.standardId ? 'Nothing matches' : 'No class lecturers yet'} description="Assign a lecturer to each semester and division." /></Card> : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className={`${TABLE} min-w-[36rem]`}>
              <thead className={HEAD}><tr><th className={TH}>Section</th><th className={TH}>Semester</th><th className={TH}>Division</th><th className={TH}>Class lecturer</th><th className={`${TH} w-24 text-right`}>Actions</th></tr></thead>
              <tbody className="divide-y divide-border">
                {rows.map((r) => (
                  <tr key={r.id} className="hover:bg-background/60">
                    <td className={TD}>{r.section ?? '-'}</td>
                    <td className={TD}>{r.standard}</td>
                    <td className={TD}>{r.division}</td>
                    <td className={`${TD} font-medium`}>{r.teacher}</td>
                    <td className={`${TD} text-right`}><span className="inline-flex gap-1">
                      <Button size="sm" variant="ghost" aria-label={`Change lecturer of ${r.standard} ${r.division}`} onClick={() => setEditing(r)}><Pencil className="size-3.5" /></Button>
                      <Button size="sm" variant="ghost" aria-label={`Remove lecturer of ${r.standard} ${r.division}`} onClick={() => setRemoving(r)}><Trash2 className="size-3.5" /></Button>
                    </span></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}
      {editing && <TeacherDialog row={editing === 'new' ? null : editing} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); refresh(); }} />}
      <ConfirmDelete open={!!removing} noun="class lecturer" onClose={() => setRemoving(null)} onConfirm={async () => {
        if (!removing) return;
        try { toast.success('Removed', (await deleteClassTeacher(removing.id)).message); refresh(); } catch (err) { toast.error('Not removed', (err as Error).message); }
      }} />
    </div>
  );
}

function TeacherDialog({ row, onClose, onSaved }: { row: ClassTeacherRow | null; onClose: () => void; onSaved: () => void }) {
  const lk = useAcademicLookups();
  const masters = useMasterLookups();
  const [scope, setScope] = React.useState<AcademicScopeValue>(() => ({ gradeId: row ? String(row.grade_id) : '', standardId: row ? String(row.standard_id) : '', divisionId: row ? String(row.division_id) : '' }));
  const [teacher, setTeacher] = React.useState(row ? String(row.teacher_id) : '');
  const [errors, setErrors] = React.useState<Record<string, string>>({});
  const [saving, setSaving] = React.useState(false);
  void lk;
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const bad: Record<string, string> = {};
    if (!scope.standardId) bad.standard_id = 'Choose the semester.';
    if (!scope.divisionId) bad.division_id = 'Choose the division.';
    if (!teacher) bad.teacher_id = 'Choose the lecturer.';
    setErrors(bad);
    if (Object.keys(bad).length) return;
    setSaving(true);
    try {
      toast.success('Saved', (await saveClassTeacher(row?.id ?? null, { standard_id: Number(scope.standardId), division_id: Number(scope.divisionId), teacher_id: Number(teacher) })).message); onSaved();
    } catch (err) {
      if (err instanceof LiveError && err.fields) setErrors(Object.fromEntries(Object.entries(err.fields).map(([k, x]) => [k, x[0]])));
      toast.error('Not saved', (err as Error).message);
    } finally { setSaving(false); }
  };
  return (
    <FormDialog open size="lg" title={row ? 'Change class lecturer' : 'Assign class lecturer'} onClose={onClose} onSubmit={submit} saving={saving}>
      <div className="grid gap-3 sm:grid-cols-3">
        <AcademicScopeSelects value={scope} onChange={setScope} required={{ standard: true, division: true }} allLabels={SCOPE_PICK} requireSemesterOption />
        {(errors.standard_id || errors.division_id) && <p className="text-support text-danger-fg sm:col-span-3" role="alert">{errors.standard_id ?? errors.division_id}</p>}
        <div className="sm:col-span-3">
          <Field label="Class lecturer" required error={errors.teacher_id}>
            {(a) => <Combobox {...a} value={teacher} placeholder="Choose lecturer" options={(masters.data?.teachers ?? []).map((t) => ({ value: String(t.id), label: t.name }))} onValueChange={setTeacher} />}
          </Field>
        </div>
      </div>
    </FormDialog>
  );
}
