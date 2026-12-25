'use client';
import * as React from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Plus } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { DatePicker } from '@/components/ui/pickers';
import { Select } from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import type { CustomProps } from '@/features/engine/types';
import { useLive } from '@/hooks/use-live';
import { cancelOtherFee, collectOtherFee, fetchFeeStudents, fetchOtherFees } from '@/services/fees';
import { toast } from '@/stores/toast-store';

function OtherFeesView({ allowCancel }: { allowCancel?: boolean }) {
  const qc = useQueryClient();
  const { ready, institute_id, syear } = useLive();
  const [open, setOpen] = React.useState(false);
  const [studentId, setStudentId] = React.useState('');
  const [headId, setHeadId] = React.useState('');
  const [amount, setAmount] = React.useState('1500');
  const [mode, setMode] = React.useState('Cash');
  const [date, setDate] = React.useState(() => new Date().toLocaleDateString('en-CA'));
  const [saving, setSaving] = React.useState(false);

  const q = useQuery({ queryKey: ['live', 'fees-other', institute_id, syear], queryFn: fetchOtherFees, enabled: ready });
  const stuQ = useQuery({ queryKey: ['live', 'fees-students-pick', institute_id, syear], queryFn: () => fetchFeeStudents({}), enabled: ready && open });

  const heads = q.data?.heads ?? [];
  const receipts = q.data?.receipts ?? [];

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const stu = (stuQ.data ?? []).find((s) => String(s.id) === studentId);
    if (!stu || !headId) return;
    setSaving(true);
    try {
      const res = await collectOtherFee({
        student_id: stu.id,
        standard_id: stu.standard_id,
        deduction_head_id: Number(headId),
        deduction_amount: Number(amount),
        payment_mode: mode,
        deduction_date: date,
      });
      toast.success('Collected', res.message);
      setOpen(false);
      qc.invalidateQueries({ queryKey: ['live', 'fees-other'] });
    } catch (err) {
      toast.error('Failed', (err as Error).message);
    } finally {
      setSaving(false);
    }
  };

  const handleCancel = async (id: number) => {
    try {
      const res = await cancelOtherFee(id, 'Cancelled from ERP');
      toast.success('Cancelled', res.message);
      qc.invalidateQueries({ queryKey: ['live', 'fees-other'] });
    } catch (err) {
      toast.error('Failed', (err as Error).message);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <Badge variant="neutral" className="tabular">{receipts.length} other fee receipts</Badge>
        {!allowCancel && <Button size="sm" onClick={() => setOpen(true)}><Plus className="size-3.5" />Collect Other Fee</Button>}
      </div>
      <Card className="overflow-hidden">
        {q.isLoading ? <div className="p-4"><Skeleton className="h-32 w-full" /></div> : receipts.length === 0 ? (
          <p className="p-8 text-center text-sm text-text-secondary">No other fee receipts found.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[43.75rem] text-left text-sm tabular">
              <thead className="border-b border-border bg-background text-support font-semibold text-text-secondary">
                <tr><th className="px-4 py-2.5">Receipt</th><th className="px-4 py-2.5">Student</th><th className="px-4 py-2.5">Head</th><th className="px-4 py-2.5">Mode</th><th className="px-4 py-2.5">Date</th><th className="px-4 py-2.5 text-right">Amount</th>{allowCancel && <th className="px-4 py-2.5 text-right">Action</th>}</tr>
              </thead>
              <tbody className="divide-y divide-border">
                {receipts.map((r: any) => (
                  <tr key={r.id}><td className="px-4 py-2.5 font-medium text-navy">#{r.receipt_id}</td><td className="px-4 py-2.5">{r.student_name}</td><td className="px-4 py-2.5">{r.head_name}</td><td className="px-4 py-2.5">{r.payment_mode}</td><td className="px-4 py-2.5">{r.date}</td><td className="px-4 py-2.5 text-right font-semibold">₹{r.amount.toLocaleString()}</td>{allowCancel && <td className="px-4 py-2.5 text-right"><Button size="sm" variant="outline" onClick={() => handleCancel(r.id)}>Cancel</Button></td>}</tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent title="Collect Other Fee" size="sm">
          <form onSubmit={submit} className="space-y-3">
            <Field label="Student" required>{(a) => <Select id={a.id} value={studentId} onValueChange={setStudentId} options={Array.from(new Map((stuQ.data ?? []).map((s) => [s.id, s])).values()).map((s) => ({ value: String(s.id), label: `${s.enrollment_no ?? s.id} · ${s.name}` }))} />}</Field>
            <Field label="Fee Head" required>{(a) => <Select id={a.id} value={headId} onValueChange={setHeadId} options={heads.map((h: any) => ({ value: String(h.id), label: `${h.display_name} (₹${h.amount})` }))} />}</Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Amount (₹)" required>{(a) => <Input {...a} type="number" min={1} step={1} required value={amount} onChange={(e) => setAmount(e.target.value)} />}</Field>
              <Field label="Mode" required>{(a) => <Select id={a.id} value={mode} onValueChange={setMode} options={[{ value: 'Cash', label: 'Cash' }, { value: 'UPI', label: 'UPI' }, { value: 'Online', label: 'Online' }]} />}</Field>
            </div>
            <Field label="Date" required>{(a) => <DatePicker id={a.id} value={date} onValueChange={setDate} />}</Field>
            <div className="flex justify-end gap-2 border-t border-border pt-3">
              <Button type="button" variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
              <Button type="submit" loading={saving}>Collect</Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}

export const LiveOtherFeesCollectScreen = (_p: CustomProps) => <OtherFeesView />;
export const LiveOtherFeesCancelScreen = (_p: CustomProps) => <OtherFeesView allowCancel />;
