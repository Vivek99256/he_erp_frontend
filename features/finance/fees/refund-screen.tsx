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
import { fetchFeeRefunds, fetchFeeStudents, storeFeeRefund } from '@/services/fees';
import { toast } from '@/stores/toast-store';

export function LiveFeesRefundScreen(_props: CustomProps) {
  const qc = useQueryClient();
  const { ready, institute_id, syear } = useLive();
  const [open, setOpen] = React.useState(false);
  const [studentId, setStudentId] = React.useState('');
  const [amount, setAmount] = React.useState('');
  const [mode, setMode] = React.useState('Bank Transfer');
  const [date, setDate] = React.useState(() => new Date().toLocaleDateString('en-CA'));
  const [accountNo, setAccountNo] = React.useState('');
  const [ifscCode, setIfscCode] = React.useState('');
  const [bankName, setBankName] = React.useState('');
  const [chequeNo, setChequeNo] = React.useState('');
  const [remarks, setRemarks] = React.useState('');
  const [saving, setSaving] = React.useState(false);

  const q = useQuery({ queryKey: ['live', 'fees-refunds', institute_id, syear], queryFn: fetchFeeRefunds, enabled: ready });
  const stuQ = useQuery({ queryKey: ['live', 'fees-students-pick', institute_id, syear], queryFn: () => fetchFeeStudents({}), enabled: ready && open });

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const stu = (stuQ.data ?? []).find((s) => String(s.id) === studentId);
    if (!stu) return;
    setSaving(true);
    try {
      const res = await storeFeeRefund({
        student_id: stu.id,
        standard_id: stu.standard_id,
        amount: Number(amount),
        payment_mode: mode,
        receipt_date: date,
        account_no: accountNo || undefined,
        ifsc_code: ifscCode || undefined,
        bank_name: bankName || undefined,
        cheque_no: chequeNo || undefined,
        remarks: remarks || undefined,
      });
      toast.success('Refund Saved', res.message);
      setOpen(false);
      qc.invalidateQueries({ queryKey: ['live', 'fees-refunds'] });
    } catch (err) {
      toast.error('Failed', (err as Error).message);
    } finally {
      setSaving(false);
    }
  };

  const rows = q.data ?? [];

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <Badge variant="neutral" className="tabular">{rows.length} refunds</Badge>
        <Button size="sm" onClick={() => setOpen(true)}><Plus className="size-3.5" />Record Refund</Button>
      </div>
      <Card className="overflow-hidden">
        {q.isLoading ? <div className="p-4"><Skeleton className="h-32 w-full" /></div> : rows.length === 0 ? (
          <p className="p-8 text-center text-sm text-text-secondary">No fee refunds recorded for this academic year.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[42.5rem] text-left text-sm tabular">
              <thead className="border-b border-border bg-background text-support font-semibold text-text-secondary">
                <tr><th className="px-4 py-2.5">Receipt</th><th className="px-4 py-2.5">Student</th><th className="px-4 py-2.5">Mode</th><th className="px-4 py-2.5">Date</th><th className="px-4 py-2.5 text-right">Amount</th><th className="px-4 py-2.5">Remarks</th></tr>
              </thead>
              <tbody className="divide-y divide-border">
                {rows.map((r: any) => (
                  <tr key={r.id}><td className="px-4 py-2.5 font-medium text-navy">{r.receipt_no}</td><td className="px-4 py-2.5">{r.student_name}</td><td className="px-4 py-2.5">{r.payment_mode}</td><td className="px-4 py-2.5">{r.receipt_date}</td><td className="px-4 py-2.5 text-right font-semibold">₹{r.amount.toLocaleString()}</td><td className="px-4 py-2.5 text-text-secondary">{r.remarks || '-'}</td></tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent title="Record Fee Refund" size="sm">
          <form onSubmit={submit} className="space-y-3">
            <Field label="Student" required>
              {(a) => (
                <Select
                  id={a.id}
                  value={studentId}
                  onValueChange={setStudentId}
                  options={Array.from(new Map((stuQ.data ?? []).map((s) => [s.id, s])).values()).map((s) => ({
                    value: String(s.id),
                    label: `${s.enrollment_no ?? s.id} · ${s.name}`,
                  }))}
                />
              )}
            </Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Amount (₹)" required>{(a) => <Input {...a} type="number" min={1} step={1} required value={amount} onChange={(e) => setAmount(e.target.value)} />}</Field>
              <Field label="Mode" required>{(a) => <Select id={a.id} value={mode} onValueChange={setMode} options={[{ value: 'Bank Transfer', label: 'Bank Transfer' }, { value: 'Cheque', label: 'Cheque' }, { value: 'Cash', label: 'Cash' }]} />}</Field>
            </div>
            <Field label="Date" required>{(a) => <DatePicker id={a.id} value={date} onValueChange={setDate} />}</Field>
            {mode !== 'Cash' && (
              <div className="grid grid-cols-2 gap-3 rounded-control border border-border bg-background/60 p-3">
                <Field label="Bank Name">{(a) => <Input {...a} value={bankName} onChange={(e) => setBankName(e.target.value)} />}</Field>
                {mode === 'Bank Transfer' ? (
                  <>
                    <Field label="Account No">{(a) => <Input {...a} value={accountNo} onChange={(e) => setAccountNo(e.target.value)} />}</Field>
                    <Field label="IFSC Code">{(a) => <Input {...a} value={ifscCode} onChange={(e) => setIfscCode(e.target.value)} />}</Field>
                  </>
                ) : (
                  <Field label="Cheque No">{(a) => <Input {...a} value={chequeNo} onChange={(e) => setChequeNo(e.target.value)} />}</Field>
                )}
              </div>
            )}
            <Field label="Remarks">{(a) => <Input {...a} value={remarks} onChange={(e) => setRemarks(e.target.value)} />}</Field>
            <div className="flex justify-end gap-2 border-t border-border pt-3">
              <Button type="button" variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
              <Button type="submit" loading={saving}>Save Refund</Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
