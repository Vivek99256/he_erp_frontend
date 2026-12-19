'use client';
import * as React from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Layers } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
import { Field } from '@/components/ui/field';
import { Select } from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { AcademicScopeSelects, EMPTY_ACADEMIC_SCOPE, type AcademicScopeValue } from '@/components/filters/academic-scope-selects';
import { useLive } from '@/hooks/use-live';
import { liveGet, type LiveList } from '@/lib/api/live';
import { toast } from '@/stores/toast-store';
import { bulkAssignBatch } from '@/services/students';
import { useAcademicLookups } from './live-hooks';

export function BulkBatchScreen() {
  const qc = useQueryClient();
  const { ready, institute_id, syear } = useLive();
  const { data: lookups } = useAcademicLookups();

  const [scope, setScope] = React.useState<AcademicScopeValue>(EMPTY_ACADEMIC_SCOPE);
  const { gradeId, standardId, divisionId } = scope;
  const [batchId, setBatchId] = React.useState('');
  const [selected, setSelected] = React.useState<Set<number>>(new Set());
  const [saving, setSaving] = React.useState(false);

  React.useEffect(() => {
    if (!standardId && lookups?.standards[0]) {
      setScope((prev) => ({ ...prev, standardId: String(lookups.standards[0].id) }));
    }
  }, [lookups, standardId]);

  const batchOpts = React.useMemo(() => {
    const all = lookups?.batches ?? [];
    const filtered = all.filter((b) => (!standardId || b.standard_id === Number(standardId)) && (!divisionId || b.division_id === Number(divisionId)));
    return filtered.length > 0 ? filtered : all;
  }, [lookups, standardId, divisionId]);

  React.useEffect(() => {
    if (batchOpts[0] && !batchOpts.some((b) => String(b.id) === batchId)) {
      setBatchId(String(batchOpts[0].id));
    }
  }, [batchOpts, batchId]);

  const batchTitleById = React.useMemo(
    () => Object.fromEntries((lookups?.batches ?? []).map((b) => [String(b.id), b.title])),
    [lookups],
  );

  const studentsQuery = useQuery({
    queryKey: ['live', 'students-batch', institute_id, syear, gradeId, standardId, divisionId],
    queryFn: () =>
      liveGet<LiveList<{ id: number; enrollment_id?: number; enrollment_no: string | null; name: string; roll_no: number | null; division: string | null; batch: string | null }>>('students', {
        institute_id,
        syear,
        grade_id: gradeId || undefined,
        standard_id: standardId || undefined,
        division_id: divisionId || undefined,
        status: 'active',
        per_page: 100,
      }),
    enabled: ready && (!!standardId || !!gradeId),
  });

  const rows = studentsQuery.data?.data ?? [];

  const assign = async () => {
    if (selected.size === 0 || !batchId) return;
    setSaving(true);
    try {
      const res = await bulkAssignBatch({ student_ids: Array.from(selected), batch_id: Number(batchId) });
      toast.success('Batch updated', res.message);
      setSelected(new Set());
      qc.invalidateQueries({ queryKey: ['live', 'students'] });
      studentsQuery.refetch();
    } catch (err) {
      toast.error('Batch update failed', (err as Error).message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-4">
      <Card className="p-4">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div className="grid flex-1 grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <AcademicScopeSelects
              lookups={lookups}
              value={scope}
              onChange={(next) => { setScope(next); setSelected(new Set()); }}
              allLabels={{ grade: 'All sections', standard: 'All semesters', division: 'All divisions' }}
            />
            <Field label="Assign batch">
              {(a) => <Select {...a} value={batchId} onValueChange={setBatchId} options={batchOpts.map((b) => ({ value: String(b.id), label: b.title }))} />}
            </Field>
          </div>
          <Button onClick={assign} disabled={selected.size === 0 || !batchId} loading={saving}>
            <Layers className="size-4" />
            Assign batch ({selected.size})
          </Button>
        </div>
      </Card>

      <Card className="overflow-hidden">
        {studentsQuery.isLoading ? (
          <div className="p-4"><Skeleton className="h-56 w-full" /></div>
        ) : rows.length === 0 ? (
          <p className="px-5 py-10 text-center text-sm text-text-secondary">No active students found.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-border bg-background text-support font-semibold text-text-secondary">
                <tr>
                  <th className="w-10 px-3 py-2.5">
                    <Checkbox
                      aria-label="Select all"
                      checked={rows.length > 0 && selected.size === rows.length}
                      onCheckedChange={(v) => setSelected(v === true ? new Set(rows.map((r) => r.id)) : new Set())}
                    />
                  </th>
                  <th className="px-3 py-2.5">Enrolment</th>
                  <th className="px-3 py-2.5">Student</th>
                  <th className="px-3 py-2.5">Roll no</th>
                  <th className="px-3 py-2.5">Division</th>
                  <th className="px-3 py-2.5">Current batch</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {rows.map((r) => (
                  <tr key={r.enrollment_id ?? r.id}>
                    <td className="px-3 py-2">
                      <Checkbox
                        aria-label={`Select ${r.name}`}
                        checked={selected.has(r.id)}
                        onCheckedChange={(v) => setSelected((prev) => { const n = new Set(prev); v === true ? n.add(r.id) : n.delete(r.id); return n; })}
                      />
                    </td>
                    <td className="px-3 py-2 tabular text-text-secondary">{r.enrollment_no || '-'}</td>
                    <td className="px-3 py-2 font-medium">{r.name}</td>
                    <td className="px-3 py-2 tabular">{r.roll_no ?? '-'}</td>
                    <td className="px-3 py-2">{r.division || '-'}</td>
                    <td className="px-3 py-2">{r.batch ? (batchTitleById[r.batch] ?? r.batch) : '-'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}
