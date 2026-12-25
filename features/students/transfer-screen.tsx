'use client';
import * as React from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowRight, CheckCircle2, TriangleAlert } from 'lucide-react';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
import { Field } from '@/components/ui/field';
import { Select } from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { useLive } from '@/hooks/use-live';
import { toast } from '@/stores/toast-store';
import { fetchPromotion, transferStudents } from '@/services/students';
import { divisionsForStandard, useAcademicLookups } from './live-hooks';

/**
 * Transfer student = move a class to the next semester (the old ERP's roll-over).
 * The current semester enrolment stays as it is; a new enrolment is added for the next period.
 */
export function TransferStudentScreen() {
  const qc = useQueryClient();
  const { ready, institute_id, syear, term_id } = useLive();
  const { data: lookups } = useAcademicLookups();

  const [sourceStd, setSourceStd] = React.useState('');
  const [sourceDiv, setSourceDiv] = React.useState('');
  const [targetDiv, setTargetDiv] = React.useState('');
  const [selected, setSelected] = React.useState<Set<number>>(new Set());
  const [saving, setSaving] = React.useState(false);
  const [skipped, setSkipped] = React.useState<{ id: number; reason: string }[]>([]);

  React.useEffect(() => {
    if (!sourceStd && lookups?.standards[0]) setSourceStd(String(lookups.standards[0].id));
  }, [lookups, sourceStd]);

  const sourceDivs = React.useMemo(
    () => divisionsForStandard(lookups?.divisions ?? [], lookups?.std_div_map ?? [], sourceStd),
    [lookups, sourceStd],
  );

  const previewQuery = useQuery({
    queryKey: ['live', 'students-promotion', institute_id, syear, term_id, sourceStd, sourceDiv],
    queryFn: () => fetchPromotion(Number(sourceStd), sourceDiv ? Number(sourceDiv) : undefined),
    enabled: ready && !!sourceStd,
  });

  const preview = previewQuery.data;
  const rows = preview?.students ?? [];
  const target = preview?.to ?? null;
  const movable = rows.filter((r) => !r.already_promoted);

  const targetDivs = React.useMemo(
    () => (target ? divisionsForStandard(lookups?.divisions ?? [], lookups?.std_div_map ?? [], String(target.standard_id)) : []),
    [lookups, target],
  );

  const toggleAll = (checked: boolean) => setSelected(checked ? new Set(movable.map((r) => r.id)) : new Set());
  const toggleOne = (id: number, checked: boolean) =>
    setSelected((prev) => {
      const next = new Set(prev);
      if (checked) next.add(id);
      else next.delete(id);
      return next;
    });

  const runTransfer = async () => {
    if (selected.size === 0) return;
    setSaving(true);
    try {
      const res = await transferStudents({
        student_ids: Array.from(selected),
        target_division_id: targetDiv ? Number(targetDiv) : undefined,
      });
      setSkipped(res.data.skipped ?? []);
      toast.success('Students moved', res.message);
      setSelected(new Set());
      qc.invalidateQueries({ queryKey: ['live', 'students'] });
      previewQuery.refetch();
    } catch (err) {
      toast.error('Transfer failed', (err as Error).message);
    } finally {
      setSaving(false);
    }
  };

  const nameById = React.useMemo(() => Object.fromEntries(rows.map((r) => [r.id, r.name])), [rows]);

  return (
    <div className="space-y-4">
      {!term_id ? (
        <Alert variant="warning" title="Select a term first">
          Moving to the next semester depends on the current term. Pick the term in the header, then continue.
        </Alert>
      ) : null}

      <Card className="p-4">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <Field label="From semester">
            {(a) => <Select {...a} value={sourceStd} onValueChange={(v) => { setSourceStd(v); setSourceDiv(''); setTargetDiv(''); setSelected(new Set()); setSkipped([]); }} options={(lookups?.standards ?? []).map((s) => ({ value: String(s.id), label: s.name }))} />}
          </Field>
          <Field label="From division">
            {(a) => <Select {...a} value={sourceDiv || '__all'} onValueChange={(v) => { setSourceDiv(v === '__all' ? '' : v); setSelected(new Set()); }} options={[{ value: '__all', label: 'All divisions' }, ...sourceDivs.map((d) => ({ value: String(d.id), label: d.name }))]} />}
          </Field>
          <Field label="Moves to">
            {(a) => (
              <div {...a} className="flex h-10 items-center gap-2 rounded-md border border-border bg-background px-3 text-sm">
                <ArrowRight className="size-4 text-text-muted" />
                {target ? (
                  <span className="truncate font-medium">{target.standard}</span>
                ) : (
                  <span className="text-text-muted">No next semester set</span>
                )}
              </div>
            )}
          </Field>
          <Field label="Division in next semester" helper="Leave as 'Same division' to keep each student's division.">
            {(a) => <Select {...a} value={targetDiv || '__same'} onValueChange={(v) => setTargetDiv(v === '__same' ? '' : v)} options={[{ value: '__same', label: 'Same division' }, ...targetDivs.map((d) => ({ value: String(d.id), label: d.name }))]} />}
          </Field>
        </div>
        <div className="mt-3 flex items-center justify-between border-t border-border pt-3">
          <span className="text-sm text-text-secondary">{selected.size} of {movable.length} student(s) selected</span>
          <Button onClick={runTransfer} disabled={selected.size === 0 || !target || !term_id} loading={saving}>
            <ArrowRight className="size-4" />
            Move to next semester
          </Button>
        </div>
      </Card>

      {skipped.length > 0 ? (
        <Alert variant="warning" title={`${skipped.length} student(s) were not moved`}>
          <ul className="mt-1 list-disc space-y-0.5 pl-5">
            {skipped.slice(0, 10).map((s) => (
              <li key={s.id}>{nameById[s.id] ?? `Student #${s.id}`}: {s.reason}</li>
            ))}
          </ul>
        </Alert>
      ) : null}

      <Card className="overflow-hidden">
        {previewQuery.isLoading ? (
          <div className="p-4"><Skeleton className="h-56 w-full" /></div>
        ) : rows.length === 0 ? (
          <p className="px-5 py-10 text-center text-sm text-text-secondary">No active students in the selected class.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-border bg-background text-support font-semibold text-text-secondary">
                <tr>
                  <th className="w-10 px-3 py-2.5">
                    <Checkbox
                      aria-label="Select all"
                      checked={movable.length > 0 && selected.size === movable.length}
                      onCheckedChange={(v) => toggleAll(v === true)}
                    />
                  </th>
                  <th className="px-3 py-2.5">Enrolment</th>
                  <th className="px-3 py-2.5">Student</th>
                  <th className="px-3 py-2.5">Roll no</th>
                  <th className="px-3 py-2.5">Division</th>
                  <th className="px-3 py-2.5">Next semester</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {rows.map((r) => (
                  <tr key={r.id}>
                    <td className="px-3 py-2">
                      <Checkbox
                        aria-label={`Select ${r.name}`}
                        checked={selected.has(r.id)}
                        disabled={r.already_promoted}
                        onCheckedChange={(v) => toggleOne(r.id, v === true)}
                      />
                    </td>
                    <td className="px-3 py-2 tabular text-text-secondary">{r.enrollment_no || '-'}</td>
                    <td className="px-3 py-2 font-medium">{r.name}</td>
                    <td className="px-3 py-2 tabular">{r.roll_no ?? '-'}</td>
                    <td className="px-3 py-2">{r.division || '-'}</td>
                    <td className="px-3 py-2">
                      {r.already_promoted ? (
                        <span className="inline-flex items-center gap-1.5 text-success"><CheckCircle2 className="size-4" />Already moved</span>
                      ) : target ? (
                        <span className="text-text-secondary">{target.standard}</span>
                      ) : (
                        <span className="inline-flex items-center gap-1.5 text-warning"><TriangleAlert className="size-4" />No next semester</span>
                      )}
                    </td>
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
