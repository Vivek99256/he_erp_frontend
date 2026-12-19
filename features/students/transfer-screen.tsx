'use client';
import * as React from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowRightLeft } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { useLive } from '@/hooks/use-live';
import { liveGet, type LiveList } from '@/lib/api/live';
import { toast } from '@/stores/toast-store';
import { transferStudents } from '@/services/students';
import { divisionsForStandard, useAcademicLookups } from './live-hooks';

export function TransferStudentScreen() {
  const qc = useQueryClient();
  const { ready, institute_id, syear } = useLive();
  const { data: lookups } = useAcademicLookups();

  const [sourceStd, setSourceStd] = React.useState('');
  const [sourceDiv, setSourceDiv] = React.useState('');
  const [targetStd, setTargetStd] = React.useState('');
  const [targetDiv, setTargetDiv] = React.useState('');
  const [remarks, setRemarks] = React.useState('');
  const [selected, setSelected] = React.useState<Set<number>>(new Set());
  const [saving, setSaving] = React.useState(false);

  React.useEffect(() => {
    if (!sourceStd && lookups?.standards[0]) setSourceStd(String(lookups.standards[0].id));
    if (!targetStd && lookups?.standards[0]) setTargetStd(String(lookups.standards[0].id));
  }, [lookups, sourceStd, targetStd]);

  const sourceDivs = React.useMemo(
    () => divisionsForStandard(lookups?.divisions ?? [], lookups?.std_div_map ?? [], sourceStd),
    [lookups, sourceStd],
  );
  const targetDivs = React.useMemo(
    () => divisionsForStandard(lookups?.divisions ?? [], lookups?.std_div_map ?? [], targetStd),
    [lookups, targetStd],
  );

  React.useEffect(() => {
    if (targetDivs[0] && !targetDivs.some((d) => String(d.id) === targetDiv)) {
      setTargetDiv(String(targetDivs[0].id));
    }
  }, [targetDivs, targetDiv]);

  const studentsQuery = useQuery({
    queryKey: ['live', 'students-transfer', institute_id, syear, sourceStd, sourceDiv],
    queryFn: () =>
      liveGet<LiveList<{ id: number; enrollment_id?: number; enrollment_no: string | null; name: string; roll_no: number | null; division: string | null }>>('students', {
        institute_id,
        syear,
        standard_id: sourceStd || undefined,
        division_id: sourceDiv || undefined,
        status: 'active',
        per_page: 100,
      }),
    enabled: ready && !!sourceStd,
  });

  const rows = studentsQuery.data?.data ?? [];

  const toggleAll = (checked: boolean) => {
    setSelected(checked ? new Set(rows.map((r) => r.id)) : new Set());
  };

  const toggleOne = (id: number, checked: boolean) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (checked) next.add(id);
      else next.delete(id);
      return next;
    });
  };

  const runTransfer = async () => {
    if (selected.size === 0 || !targetStd || !targetDiv) return;
    setSaving(true);
    try {
      const res = await transferStudents({
        student_ids: Array.from(selected),
        target_standard_id: Number(targetStd),
        target_division_id: Number(targetDiv),
        remarks: remarks || undefined,
      });
      toast.success('Students transferred', res.message);
      setSelected(new Set());
      qc.invalidateQueries({ queryKey: ['live', 'students'] });
      studentsQuery.refetch();
    } catch (err) {
      toast.error('Transfer failed', (err as Error).message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-4">
      <Card className="p-4">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <Field label="From standard">
            {(a) => <Select {...a} value={sourceStd} onValueChange={(v) => { setSourceStd(v); setSourceDiv(''); setSelected(new Set()); }} options={(lookups?.standards ?? []).map((s) => ({ value: String(s.id), label: s.name }))} />}
          </Field>
          <Field label="From division">
            {(a) => <Select {...a} value={sourceDiv || '__all'} onValueChange={(v) => { setSourceDiv(v === '__all' ? '' : v); setSelected(new Set()); }} options={[{ value: '__all', label: 'All divisions' }, ...sourceDivs.map((d) => ({ value: String(d.id), label: d.name }))]} />}
          </Field>
          <Field label="Transfer to standard">
            {(a) => <Select {...a} value={targetStd} onValueChange={setTargetStd} options={(lookups?.standards ?? []).map((s) => ({ value: String(s.id), label: s.name }))} />}
          </Field>
          <Field label="Transfer to division">
            {(a) => <Select {...a} value={targetDiv} onValueChange={setTargetDiv} options={targetDivs.map((d) => ({ value: String(d.id), label: d.name }))} />}
          </Field>
          <Field label="Remarks">
            {(a) => <Input {...a} value={remarks} onChange={(e) => setRemarks(e.target.value)} placeholder="Optional note" />}
          </Field>
        </div>
        <div className="mt-3 flex items-center justify-between border-t border-border pt-3">
          <span className="text-sm text-text-secondary">{selected.size} student(s) selected</span>
          <Button onClick={runTransfer} disabled={selected.size === 0 || !targetStd || !targetDiv} loading={saving}>
            <ArrowRightLeft className="size-4" />
            Transfer selected
          </Button>
        </div>
      </Card>

      <Card className="overflow-hidden">
        {studentsQuery.isLoading ? (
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
                      checked={rows.length > 0 && selected.size === rows.length}
                      onCheckedChange={(v) => toggleAll(v === true)}
                    />
                  </th>
                  <th className="px-3 py-2.5">Enrolment</th>
                  <th className="px-3 py-2.5">Student</th>
                  <th className="px-3 py-2.5">Roll no</th>
                  <th className="px-3 py-2.5">Current division</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {rows.map((r) => (
                  <tr key={r.enrollment_id ?? r.id}>
                    <td className="px-3 py-2">
                      <Checkbox
                        aria-label={`Select ${r.name}`}
                        checked={selected.has(r.id)}
                        onCheckedChange={(v) => toggleOne(r.id, v === true)}
                      />
                    </td>
                    <td className="px-3 py-2 tabular text-text-secondary">{r.enrollment_no || '-'}</td>
                    <td className="px-3 py-2 font-medium">{r.name}</td>
                    <td className="px-3 py-2 tabular">{r.roll_no ?? '-'}</td>
                    <td className="px-3 py-2">{r.division || '-'}</td>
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
