'use client';
import * as React from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Search } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import type { CustomProps } from '@/features/engine/types';
import { useLive } from '@/hooks/use-live';
import { fetchFeeWaivers, storeFeeWaiver } from '@/services/fees';
import { toast } from '@/stores/toast-store';

export function LiveFeesWaiverScreen(_props: CustomProps) {
  const qc = useQueryClient();
  const { ready, institute_id, syear } = useLive();
  const [search, setSearch] = React.useState('');
  const [appliedQ, setAppliedQ] = React.useState('');
  const [drafts, setDrafts] = React.useState<Record<number, { amount: string; remarks: string }>>({});
  const [savingId, setSavingId] = React.useState<number | null>(null);

  const q = useQuery({
    queryKey: ['live', 'fees-waivers', institute_id, syear, appliedQ],
    queryFn: () => fetchFeeWaivers(appliedQ),
    enabled: ready,
    staleTime: 15_000,
  });

  const rows = q.data ?? [];

  React.useEffect(() => {
    if (!q.data) return;
    const next: Record<number, { amount: string; remarks: string }> = {};
    for (const r of q.data) {
      next[r.student_id] = {
        amount: String(r.amount ?? 0),
        remarks: r.remarks ?? '',
      };
    }
    setDrafts(next);
  }, [q.data]);

  const saveRow = async (studentId: number) => {
    const d = drafts[studentId] ?? { amount: '0', remarks: '' };
    setSavingId(studentId);
    try {
      const res = await storeFeeWaiver({
        student_id: studentId,
        amount: Number(d.amount) || 0,
        remarks: d.remarks || undefined,
      });
      toast.success('Saved', res.message);
      qc.invalidateQueries({ queryKey: ['live', 'fees-waivers'] });
      qc.invalidateQueries({ queryKey: ['live', 'fees-students'] });
    } catch (err) {
      toast.error('Failed', (err as Error).message);
    } finally {
      setSavingId(null);
    }
  };

  return (
    <div className="space-y-4">
      <Card className="p-3.5">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            setAppliedQ(search.trim());
          }}
          className="flex flex-wrap items-center justify-between gap-2"
        >
          <div className="flex min-w-[16.25rem] flex-1 max-w-lg gap-2">
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search student by name, enrollment no, or mobile..."
            />
            <Button type="submit" size="sm">
              <Search className="size-3.5" />
              Search
            </Button>
          </div>
          <Badge variant="neutral" className="tabular">{rows.length} students</Badge>
        </form>
      </Card>

      <Card className="overflow-hidden">
        {!ready || q.isLoading ? (
          <div className="p-4"><Skeleton className="h-32 w-full" /></div>
        ) : rows.length === 0 ? (
          <p className="p-8 text-center text-sm text-text-secondary">
            {appliedQ ? 'No students matched your search.' : 'Search a student by name, enrollment no, or mobile to assign a waiver.'}
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[51.25rem] text-left text-sm tabular">
              <thead className="border-b border-border bg-background text-support font-semibold text-text-secondary">
                <tr>
                  <th className="px-4 py-2.5">Enrolment</th>
                  <th className="px-4 py-2.5">Student</th>
                  <th className="px-4 py-2.5">Semester / Div</th>
                  <th className="w-40 px-4 py-2.5">Waiver Amount (₹)</th>
                  <th className="w-64 px-4 py-2.5">Remarks</th>
                  <th className="px-4 py-2.5 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {rows.map((r, idx) => {
                  const d = drafts[r.student_id] ?? { amount: String(r.amount ?? 0), remarks: r.remarks ?? '' };
                  return (
                    <tr key={`${r.student_id}-${r.id}-${idx}`} className="hover:bg-background/60">
                      <td className="px-4 py-2.5 font-medium text-navy">{r.enrollment_no || `#${r.student_id}`}</td>
                      <td className="px-4 py-2.5 font-medium">{r.student_name}</td>
                      <td className="px-4 py-2.5 text-text-secondary">
                        {r.standard_name || '-'}
                        {r.division_name ? ` / ${r.division_name}` : ''}
                      </td>
                      <td className="px-4 py-2.5">
                        <Input
                          type="number"
                          min={0}
                          step={1}
                          className="h-8"
                          value={d.amount}
                          onChange={(e) =>
                            setDrafts((p) => ({
                              ...p,
                              [r.student_id]: { ...d, amount: e.target.value },
                            }))
                          }
                        />
                      </td>
                      <td className="px-4 py-2.5">
                        <Input
                          className="h-8"
                          placeholder="Reason / Scholarship note"
                          value={d.remarks}
                          onChange={(e) =>
                            setDrafts((p) => ({
                              ...p,
                              [r.student_id]: { ...d, remarks: e.target.value },
                            }))
                          }
                        />
                      </td>
                      <td className="px-4 py-2.5 text-right">
                        <Button size="sm" loading={savingId === r.student_id} onClick={() => saveRow(r.student_id)}>
                          Save
                        </Button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}
