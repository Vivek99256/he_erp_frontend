'use client';
import * as React from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import { AcademicScopeSelects, type AcademicScopeValue } from '@/components/filters/academic-scope-selects';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { DatePicker } from '@/components/ui/pickers';
import { EmptyState, ErrorState } from '@/components/ui/states';
import { useLive } from '@/hooks/use-live';
import { LiveError } from '@/lib/api/live';
import { deletePlanner, fetchPlanner, savePlanner, type PlannerRow } from '@/services/academic-masters';
import { toast } from '@/stores/toast-store';
import { ConfirmDelete } from '@/features/transport/master-screen';
import { FormDialog } from '@/features/exam/common';
import { HEAD, Loading, TABLE, TD, TH, day } from '@/features/finance/deposit/common';
import { SCOPE_ALL, SCOPE_PICK, useHeaderScope } from './common';

/** Division Planner: how many students each semester + division may admit, and over which dates. */
export function PlannerScreen() {
  const qc = useQueryClient();
  const { ready, institute_id, syear, term_id } = useLive();
  const [scope, setScope] = useHeaderScope();
  const [editing, setEditing] = React.useState<PlannerRow | 'new' | null>(null);
  const [removing, setRemoving] = React.useState<PlannerRow | null>(null);
  const list = useQuery({ queryKey: ['live', 'am-planner', institute_id, syear, term_id], queryFn: fetchPlanner, enabled: ready, staleTime: 0, retry: false });
  const refresh = () => qc.invalidateQueries({ queryKey: ['live', 'am-planner'] });
  if (!ready || list.isLoading) return <Loading />;
  if (list.error || !list.data) return <ErrorState description={(list.error as Error)?.message ?? 'Could not load'} onRetry={() => list.refetch()} />;
  const rows = list.data.filter((r) => (!scope.gradeId || String(r.grade_id) === scope.gradeId) && (!scope.standardId || String(r.standard_id) === scope.standardId) && (!scope.divisionId || String(r.division_id) === scope.divisionId));
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="grid gap-3 sm:grid-cols-3"><AcademicScopeSelects value={scope} onChange={setScope} allLabels={SCOPE_ALL} /></div>
        <Button onClick={() => setEditing('new')}><Plus className="size-3.5" />Add plan</Button>
      </div>
      {rows.length === 0 ? <Card><EmptyState title={scope.gradeId || scope.standardId ? 'Nothing matches' : 'No division plans yet'} description="Set the seat capacity of each semester and division." /></Card> : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className={`${TABLE} min-w-[44rem]`}>
              <thead className={HEAD}><tr><th className={TH}>Semester</th><th className={TH}>Division</th><th className={`${TH} text-right`}>Capacity</th><th className={`${TH} text-right`}>Students</th><th className={TH}>Seats</th><th className={TH}>From</th><th className={TH}>To</th><th className={`${TH} w-24 text-right`}>Actions</th></tr></thead>
              <tbody className="divide-y divide-border">
                {rows.map((r) => {
                  const left = (r.capacity ?? 0) - r.students;
                  return (
                    <tr key={r.id} className="hover:bg-background/60">
                      <td className={`${TD} font-medium`}>{r.standard}</td>
                      <td className={TD}>{r.division}</td>
                      <td className={`${TD} text-right`}>{r.capacity ?? '-'}</td>
                      <td className={`${TD} text-right`}>{r.students}</td>
                      <td className={TD}>{r.capacity == null ? '-' : left < 0 ? <Badge variant="danger">{-left} over</Badge> : left === 0 ? <Badge variant="warning">Full</Badge> : <Badge variant="success">{left} left</Badge>}</td>
                      <td className={TD}>{r.start_date ? day(r.start_date) : '-'}</td>
                      <td className={TD}>{r.end_date ? day(r.end_date) : '-'}</td>
                      <td className={`${TD} text-right`}><span className="inline-flex gap-1">
                        <Button size="sm" variant="ghost" aria-label={`Edit plan of ${r.standard} ${r.division}`} onClick={() => setEditing(r)}><Pencil className="size-3.5" /></Button>
                        <Button size="sm" variant="ghost" aria-label={`Delete plan of ${r.standard} ${r.division}`} onClick={() => setRemoving(r)}><Trash2 className="size-3.5" /></Button>
                      </span></td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Card>
      )}
      {editing && <PlanDialog row={editing === 'new' ? null : editing} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); refresh(); }} />}
      <ConfirmDelete open={!!removing} noun="division plan" onClose={() => setRemoving(null)} onConfirm={async () => {
        if (!removing) return;
        try { toast.success('Deleted', (await deletePlanner(removing.id)).message); refresh(); } catch (err) { toast.error('Not deleted', (err as Error).message); }
      }} />
    </div>
  );
}

function PlanDialog({ row, onClose, onSaved }: { row: PlannerRow | null; onClose: () => void; onSaved: () => void }) {
  const [scope, setScope] = React.useState<AcademicScopeValue>(() => ({ gradeId: row ? String(row.grade_id) : '', standardId: row ? String(row.standard_id) : '', divisionId: row ? String(row.division_id) : '' }));
  const [v, setV] = React.useState({ capacity: row?.capacity != null ? String(row.capacity) : '', start_date: row?.start_date ?? '', end_date: row?.end_date ?? '' });
  const [errors, setErrors] = React.useState<Record<string, string>>({});
  const [saving, setSaving] = React.useState(false);
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const bad: Record<string, string> = {};
    if (!scope.standardId) bad.standard_id = 'Choose the semester.';
    if (!scope.divisionId) bad.division_id = 'Choose the division.';
    const cap = Number(v.capacity);
    if (!v.capacity || !Number.isInteger(cap) || cap < 1 || cap > 9999) bad.capacity = 'Enter a whole number from 1 to 9999.';
    if (!v.start_date) bad.start_date = 'Start date is required.';
    if (!v.end_date) bad.end_date = 'End date is required.';
    if (v.start_date && v.end_date && v.end_date < v.start_date) bad.end_date = 'End date cannot be before the start date.';
    setErrors(bad);
    if (Object.keys(bad).length) return;
    setSaving(true);
    try {
      toast.success('Saved', (await savePlanner(row?.id ?? null, { standard_id: Number(scope.standardId), division_id: Number(scope.divisionId), capacity: cap, start_date: v.start_date, end_date: v.end_date })).message); onSaved();
    } catch (err) {
      if (err instanceof LiveError && err.fields) setErrors(Object.fromEntries(Object.entries(err.fields).map(([k, x]) => [k, x[0]])));
      toast.error('Not saved', (err as Error).message);
    } finally { setSaving(false); }
  };
  return (
    <FormDialog open size="lg" title={row ? 'Edit division plan' : 'Add division plan'} onClose={onClose} onSubmit={submit} saving={saving}>
      <div className="grid gap-3 sm:grid-cols-3">
        <AcademicScopeSelects value={scope} onChange={setScope} required={{ standard: true, division: true }} allLabels={SCOPE_PICK} requireSemesterOption />
        {(errors.standard_id || errors.division_id) && <p className="text-support text-danger-fg sm:col-span-3" role="alert">{errors.standard_id ?? errors.division_id}</p>}
        <Field label="Capacity" required error={errors.capacity}>{(a) => <Input {...a} inputMode="numeric" maxLength={4} value={v.capacity} onChange={(e) => setV((s) => ({ ...s, capacity: e.target.value.replace(/\D/g, '') }))} />}</Field>
        <Field label="Start date" required error={errors.start_date}>{(a) => <DatePicker id={a.id} value={v.start_date} onValueChange={(x) => setV((s) => ({ ...s, start_date: x }))} aria-invalid={a['aria-invalid']} aria-describedby={a['aria-describedby']} />}</Field>
        <Field label="End date" required error={errors.end_date}>{(a) => <DatePicker id={a.id} value={v.end_date} min={v.start_date || undefined} onValueChange={(x) => setV((s) => ({ ...s, end_date: x }))} aria-invalid={a['aria-invalid']} aria-describedby={a['aria-describedby']} />}</Field>
      </div>
    </FormDialog>
  );
}
