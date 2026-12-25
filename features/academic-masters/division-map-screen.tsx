'use client';
import * as React from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Save } from 'lucide-react';
import { AcademicScopeSelects } from '@/components/filters/academic-scope-selects';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
import { EmptyState, ErrorState } from '@/components/ui/states';
import { useAcademicLookups, standardsForSection } from '@/hooks/use-academic-lookups';
import { useLive } from '@/hooks/use-live';
import { fetchDivisionMap, saveDivisionMap } from '@/services/academic-masters';
import { toast } from '@/stores/toast-store';
import { HEAD, Loading, TABLE, TD, TH } from '@/features/finance/deposit/common';
import { SCOPE_ALL, useHeaderScope } from './common';

/** Semester Division Mapping: which divisions each semester of the header's term has. */
export function DivisionMapScreen() {
  const qc = useQueryClient();
  const { ready, institute_id, term_id } = useLive();
  const lk = useAcademicLookups();
  const [scope, setScope] = useHeaderScope();
  const map = useQuery({ queryKey: ['live', 'division-map', institute_id, term_id], queryFn: fetchDivisionMap, enabled: ready, staleTime: 0, retry: false });
  /** edits not saved yet: semester id -> division ids */
  const [draft, setDraft] = React.useState<Record<number, number[]>>({});
  const [saving, setSaving] = React.useState(false);
  React.useEffect(() => { setDraft({}); }, [institute_id, term_id]);
  if (!ready || lk.isLoading || map.isLoading) return <Loading />;
  if (map.error || !map.data || !lk.data) return <ErrorState description={((map.error ?? lk.error) as Error)?.message ?? 'Could not load'} onRetry={() => { map.refetch(); lk.refetch(); }} />;
  const saved = new Map(map.data.map((r) => [r.standard_id, r.division_ids]));
  const current = (id: number) => draft[id] ?? saved.get(id) ?? [];
  const divisions = lk.data.divisions;
  const rows = standardsForSection(lk.data.standards, scope.gradeId).filter((s) => !scope.standardId || String(s.id) === scope.standardId);
  const sectionOf = new Map(lk.data.sections.map((s) => [s.id, s.title]));
  const dirty = Object.keys(draft).filter((k) => JSON.stringify([...(draft[Number(k)] ?? [])].sort()) !== JSON.stringify([...(saved.get(Number(k)) ?? [])].sort())).map(Number);
  const toggle = (std: number, div: number, on: boolean) => setDraft((d) => {
    const cur = d[std] ?? saved.get(std) ?? [];
    return { ...d, [std]: on ? [...new Set([...cur, div])] : cur.filter((x) => x !== div) };
  });
  const saveAll = async () => {
    setSaving(true);
    let done = 0;
    try {
      for (const id of dirty) { await saveDivisionMap(id, draft[id]); done++; setDraft((d) => { const n = { ...d }; delete n[id]; return n; }); }
      toast.success('Divisions mapped', `${done} ${done === 1 ? 'semester' : 'semesters'} updated.`);
    } catch (err) { toast.error(done ? `Saved ${done}, then stopped` : 'Not saved', (err as Error).message); } finally {
      setSaving(false);
      qc.invalidateQueries({ queryKey: ['live', 'division-map'] }); qc.invalidateQueries({ queryKey: ['live', 'lookups', 'academics'] });
    }
  };
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="grid gap-3 sm:grid-cols-2"><AcademicScopeSelects value={scope} onChange={setScope} showDivision={false} allLabels={SCOPE_ALL} /></div>
        <div className="flex items-center gap-3">
          {dirty.length > 0 && <span className="text-support text-text-secondary">{dirty.length} {dirty.length === 1 ? 'semester' : 'semesters'} changed</span>}
          {dirty.length > 0 && <Button variant="ghost" onClick={() => setDraft({})} disabled={saving}>Discard</Button>}
          <Button onClick={saveAll} disabled={dirty.length === 0 || saving}><Save className="size-3.5" />{saving ? 'Saving' : 'Save changes'}</Button>
        </div>
      </div>
      {rows.length === 0 ? <Card><EmptyState title="No semesters" description="There are no semesters for this term and section." /></Card> : divisions.length === 0 ? <Card><EmptyState title="No divisions yet" description="Create divisions first, then map them to semesters." /></Card> : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className={`${TABLE} min-w-[32rem]`}>
              <thead className={HEAD}><tr><th className={TH}>Semester</th><th className={TH}>Section</th>{divisions.map((d) => <th key={d.id} className={`${TH} text-center`}>{d.name}</th>)}</tr></thead>
              <tbody className="divide-y divide-border">
                {rows.map((s) => (
                  <tr key={s.id} className={`hover:bg-background/60 ${dirty.includes(s.id) ? 'bg-primary-soft/40' : ''}`}>
                    <td className={`${TD} font-medium`}>{s.name}</td>
                    <td className={TD}>{sectionOf.get(s.grade_id) ?? '-'}</td>
                    {divisions.map((d) => (
                      <td key={d.id} className={`${TD} text-center`}>
                        <Checkbox aria-label={`${s.name}, division ${d.name}`} checked={current(s.id).includes(d.id)} disabled={saving} onCheckedChange={(v) => toggle(s.id, d.id, v === true)} />
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}
      <p className="text-support text-text-secondary">A division cannot be taken off a semester while students are still in it.</p>
    </div>
  );
}
