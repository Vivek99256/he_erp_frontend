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
import { EmptyState, ErrorState } from '@/components/ui/states';
import { useAcademicLookups } from '@/hooks/use-academic-lookups';
import { useLive } from '@/hooks/use-live';
import { LiveError } from '@/lib/api/live';
import { fetchBatches, saveBatches, type BatchGroup } from '@/services/academic-masters';
import { toast } from '@/stores/toast-store';
import { ConfirmDelete } from '@/features/transport/master-screen';
import { FormDialog } from '@/features/exam/common';
import { HEAD, Loading, TABLE, TD, TH } from '@/features/finance/deposit/common';
import { SCOPE_ALL, SCOPE_PICK, useHeaderScope } from './common';

/** Create Batch: the practical batches of each semester + division. */
export function BatchesScreen() {
  const qc = useQueryClient();
  const { ready, institute_id, term_id } = useLive();
  const lk = useAcademicLookups();
  const [scope, setScope] = useHeaderScope();
  const [editing, setEditing] = React.useState<{ standard_id: number; division_id: number } | 'new' | null>(null);
  const [removing, setRemoving] = React.useState<BatchGroup | null>(null);
  const list = useQuery({ queryKey: ['live', 'am-batches', institute_id, term_id], queryFn: fetchBatches, enabled: ready, staleTime: 0, retry: false });
  const refresh = () => { qc.invalidateQueries({ queryKey: ['live', 'am-batches'] }); qc.invalidateQueries({ queryKey: ['live', 'lookups', 'academics'] }); };
  if (!ready || lk.isLoading || list.isLoading) return <Loading />;
  if (list.error || !list.data || !lk.data) return <ErrorState description={((list.error ?? lk.error) as Error)?.message ?? 'Could not load'} onRetry={() => { list.refetch(); lk.refetch(); }} />;
  const gradeOf = new Map(lk.data.standards.map((s) => [s.id, String(s.grade_id)]));
  const rows = list.data.filter((r) => (!scope.gradeId || gradeOf.get(r.standard_id) === scope.gradeId) && (!scope.standardId || String(r.standard_id) === scope.standardId) && (!scope.divisionId || String(r.division_id) === scope.divisionId));
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="grid gap-3 sm:grid-cols-3"><AcademicScopeSelects value={scope} onChange={setScope} allLabels={SCOPE_ALL} /></div>
        <Button onClick={() => setEditing('new')}><Plus className="size-3.5" />Add batches</Button>
      </div>
      {rows.length === 0 ? <Card><EmptyState title={scope.standardId || scope.gradeId ? 'Nothing matches' : 'No batches yet'} description="Add batches to a semester and division to split it for practicals." /></Card> : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className={`${TABLE} min-w-[36rem]`}>
              <thead className={HEAD}><tr><th className={TH}>Semester</th><th className={TH}>Division</th><th className={TH}>Batches</th><th className={`${TH} w-24 text-right`}>Actions</th></tr></thead>
              <tbody className="divide-y divide-border">
                {rows.map((r) => (
                  <tr key={`${r.standard_id}-${r.division_id}`} className="hover:bg-background/60">
                    <td className={`${TD} font-medium`}>{r.standard}</td>
                    <td className={TD}>{r.division}</td>
                    <td className={TD}><span className="flex flex-wrap gap-1">{r.batches.map((b) => <Badge key={b.id} variant="neutral">{b.title}</Badge>)}</span></td>
                    <td className={`${TD} text-right`}><span className="inline-flex gap-1">
                      <Button size="sm" variant="ghost" aria-label={`Edit batches of ${r.standard} ${r.division}`} onClick={() => setEditing(r)}><Pencil className="size-3.5" /></Button>
                      <Button size="sm" variant="ghost" aria-label={`Remove batches of ${r.standard} ${r.division}`} onClick={() => setRemoving(r)}><Trash2 className="size-3.5" /></Button>
                    </span></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}
      {editing && <BatchDialog group={editing === 'new' ? null : list.data.find((g) => g.standard_id === editing.standard_id && g.division_id === editing.division_id) ?? null} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); refresh(); }} />}
      <ConfirmDelete open={!!removing} noun="batch group" onClose={() => setRemoving(null)} onConfirm={async () => {
        if (!removing) return;
        try { toast.success('Removed', (await saveBatches(removing.standard_id, removing.division_id, [])).message); refresh(); } catch (err) { toast.error('Not removed', (err as Error).message); }
      }} />
    </div>
  );
}

function BatchDialog({ group, onClose, onSaved }: { group: BatchGroup | null; onClose: () => void; onSaved: () => void }) {
  const lk = useAcademicLookups();
  const standards = lk.data?.standards ?? [];
  const [scope, setScope] = React.useState<AcademicScopeValue>(() => ({
    gradeId: String(standards.find((s) => s.id === group?.standard_id)?.grade_id ?? ''), standardId: group ? String(group.standard_id) : '', divisionId: group ? String(group.division_id) : '',
  }));
  const [titles, setTitles] = React.useState<string[]>(() => (group ? group.batches.map((b) => b.title) : ['']));
  const [errors, setErrors] = React.useState<Record<string, string>>({});
  const [saving, setSaving] = React.useState(false);
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const bad: Record<string, string> = {};
    const clean = titles.map((t) => t.trim()).filter(Boolean);
    if (!scope.standardId) bad.standard_id = 'Choose the semester.';
    if (!scope.divisionId) bad.division_id = 'Choose the division.';
    if (new Set(clean.map((t) => t.toLowerCase())).size !== clean.length) bad.titles = 'Batch names must be different from each other.';
    if (clean.length === 0) bad.titles = 'Add at least one batch.';
    setErrors(bad);
    if (Object.keys(bad).length) return;
    setSaving(true);
    try {
      toast.success('Saved', (await saveBatches(Number(scope.standardId), Number(scope.divisionId), clean)).message); onSaved();
    } catch (err) {
      if (err instanceof LiveError && err.fields) setErrors(Object.fromEntries(Object.entries(err.fields).map(([k, x]) => [k.startsWith('titles') ? 'titles' : k, x[0]])));
      toast.error('Not saved', (err as Error).message);
    } finally { setSaving(false); }
  };
  return (
    <FormDialog open size="lg" title={group ? 'Edit batches' : 'Add batches'} onClose={onClose} onSubmit={submit} saving={saving}>
      <div className="grid gap-3 sm:grid-cols-3">
        <AcademicScopeSelects value={scope} onChange={setScope} required={{ standard: true, division: true }} allLabels={SCOPE_PICK} requireSemesterOption disabled={!!group} />
        {(errors.standard_id || errors.division_id) && <p className="text-support text-danger-fg sm:col-span-3" role="alert">{errors.standard_id ?? errors.division_id}</p>}
        <div className="space-y-2 sm:col-span-3">
          <Field label="Batch names" required error={errors.titles} helper="Up to 20 letters each, such as A1 or Batch 2.">
            {(a) => (
              <div className="space-y-2">
                {titles.map((t, i) => (
                  <div key={i} className="flex gap-2">
                    <Input {...(i === 0 ? a : {})} aria-label={`Batch ${i + 1}`} maxLength={20} value={t} onChange={(e) => setTitles((l) => l.map((x, j) => (j === i ? e.target.value : x)))} />
                    <Button type="button" variant="ghost" aria-label={`Remove batch ${i + 1}`} disabled={titles.length === 1} onClick={() => setTitles((l) => l.filter((_, j) => j !== i))}><Trash2 className="size-3.5" /></Button>
                  </div>
                ))}
              </div>
            )}
          </Field>
          <Button type="button" size="sm" variant="secondary" onClick={() => setTitles((l) => [...l, ''])}><Plus className="size-3.5" />Add another batch</Button>
        </div>
      </div>
    </FormDialog>
  );
}
