'use client';
import * as React from 'react';
import { useQuery } from '@tanstack/react-query';
import { AlertCircle, CheckCircle2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { DatePicker } from '@/components/ui/pickers';
import { Select } from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { fmtCurrency } from '@/lib/utils';
import {
  collectFee,
  fetchFeeDues,
  type FeeDues,
  type FeeReceiptPrintData,
  type FeeStudentRow,
} from '@/services/fees';
import { toast } from '@/stores/toast-store';

const today = () => new Date().toLocaleDateString('en-CA');
const num = (v: string) => (Number.isFinite(Number(v)) ? Number(v) : 0);

interface HeadRow { key: string; title: string; due: number }

/** Heads still to pay for the ticked months: regular heads month by month, plus additional and previous-year fees. */
function headsFor(dues: FeeDues, months: string[]): HeadRow[] {
  const byKey = new Map<string, HeadRow>();
  const regular = new Set<string>();
  for (const [monthId, heads] of Object.entries(dues.heads_by_month ?? {})) {
    for (const h of heads) {
      regular.add(h.key);
      if (!months.includes(monthId) || h.due <= 0) continue;
      const cur = byKey.get(h.key);
      if (cur) cur.due += h.due;
      else byKey.set(h.key, { key: h.key, title: h.title, due: h.due });
    }
  }
  for (const [title, key] of Object.entries(dues.final_fee_name ?? {})) {
    if (regular.has(key)) continue;
    const due = Number(dues.final_fee?.[title] ?? 0);
    if (due > 0) byKey.set(key, { key, title, due });
  }
  return [...byKey.values()];
}

export function CollectDialog({
  student,
  onClose,
  onDone,
}: {
  student: FeeStudentRow | null;
  onClose: () => void;
  onDone: (receipt: FeeReceiptPrintData) => void;
}) {
  const open = student !== null;
  const q = useQuery({
    queryKey: ['live', 'fees-dues', student?.id],
    queryFn: () => fetchFeeDues(student!.id),
    enabled: open,
    staleTime: 0,
    gcTime: 0,
  });
  const dues = q.data;

  const [months, setMonths] = React.useState<string[]>([]);
  const [amounts, setAmounts] = React.useState<Record<string, string>>({});
  const [discount, setDiscount] = React.useState('0');
  const [fine, setFine] = React.useState('0');
  const [mode, setMode] = React.useState('Cash');
  const [date, setDate] = React.useState(today);
  const [chequeNo, setChequeNo] = React.useState('');
  const [bankName, setBankName] = React.useState('');
  const [bankBranch, setBankBranch] = React.useState('');
  const [chequeDate, setChequeDate] = React.useState(today);
  const [remarks, setRemarks] = React.useState('');
  const [saving, setSaving] = React.useState(false);

  // Start from "every month that still has something to pay" each time the dues load.
  React.useEffect(() => {
    if (!dues) return;
    const due = Object.values(dues.total_fees ?? {}).filter((m) => Number(m.remain) > 0).map((m) => String(m.month_id));
    setMonths(due);
    const waiver = Number(dues.fees_waiver?.amount ?? 0);
    setDiscount(String(waiver > 0 ? waiver : 0));
    setFine(String(Number(dues.config_late_fine ?? 0) || 0));
    setMode('Cash');
    setChequeNo(''); setBankName(''); setBankBranch(''); setRemarks('');
    setDate(today()); setChequeDate(today());
  }, [dues]);

  const heads = React.useMemo(() => (dues ? headsFor(dues, months) : []), [dues, months]);
  // Pre-fill each head with what is due; the cashier can lower it to part-pay.
  React.useEffect(() => {
    setAmounts(Object.fromEntries(heads.map((h) => [h.key, String(h.due)])));
  }, [heads]);

  const headsTotal = heads.reduce((t, h) => t + num(amounts[h.key] ?? '0'), 0);
  const disc = Math.min(num(discount), headsTotal);
  const fineAmt = num(fine);
  const net = Math.max(0, headsTotal - disc) + fineAmt;
  const needsBank = mode === 'Cheque' || mode === 'DD' || mode === 'NACH';
  const modes = Object.values(dues?.payment_modes ?? { Cash: 'Cash', Cheque: 'Cheque', UPI: 'UPI', Online: 'Online' });
  const overDue = heads.some((h) => num(amounts[h.key] ?? '0') > h.due + 0.001);

  const toggleMonth = (id: string, on: boolean) =>
    setMonths((m) => (on ? [...m, id] : m.filter((x) => x !== id)));

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!student || !dues) return;
    const feesData: Record<string, number> = {};
    for (const h of heads) {
      const v = num(amounts[h.key] ?? '0');
      if (v > 0) feesData[h.key] = v;
    }
    if (months.length === 0 || Object.keys(feesData).length === 0) {
      toast.error('Nothing to collect', 'Tick a month and enter an amount against at least one fee head.');
      return;
    }
    setSaving(true);
    try {
      const res = await collectFee({
        student_id: student.id,
        months,
        fees_data: feesData,
        discount: disc || undefined,
        fine: fineAmt || undefined,
        payment_mode: mode,
        receiptdate: date,
        cheque_no: chequeNo || undefined,
        bank_name: bankName || undefined,
        bank_branch: bankBranch || undefined,
        cheque_date: needsBank ? chequeDate : undefined,
        remarks: remarks || undefined,
      });
      toast.success('Fee collected', res.message);
      onDone({
        id: res.data.id,
        receipt_no: res.data.receipt_no,
        student_name: student.name,
        enrollment_no: student.enrollment_no,
        standard_name: student.standard_name,
        division_name: student.division_name,
        edu_year: res.data.edu_year,
        amount: res.data.net_total,
        fine: res.data.fine,
        discount: res.data.discount,
        net_total: res.data.net_total,
        in_words: res.data.in_words,
        payment_mode: mode,
        bank_name: bankName || null,
        cheque_no: chequeNo || null,
        receiptdate: date,
        remarks,
        receipt_css: res.data.receipt_css,
        receipt_html: res.data.receipt_html,
        header: res.data.header,
      });
    } catch (err) {
      toast.error('Collection failed', (err as Error).message);
    } finally {
      setSaving(false);
    }
  };

  const monthRows = Object.values(dues?.total_fees ?? {});

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent
        title={`Collect fee · ${student?.name ?? ''}`}
        description={dues ? `${dues.stu_data.stddiv} · Enrolment ${dues.stu_data.enrollment}` : undefined}
        size="lg"
      >
        {q.isLoading ? (
          <div className="space-y-2">{Array.from({ length: 5 }).map((_, i) => <Skeleton key={i} className="h-10 w-full" />)}</div>
        ) : q.isError ? (
          <p className="flex items-center gap-2 text-sm text-danger-fg"><AlertCircle className="size-4" />{(q.error as Error).message}</p>
        ) : dues ? (
          <form onSubmit={submit} className="space-y-4">
            <section aria-label="Months">
              <h3 className="mb-2 text-sm font-semibold text-navy">Fee months</h3>
              <div className="overflow-x-auto rounded-control border border-border">
                <table className="w-full text-left text-sm tabular">
                  <thead className="bg-background text-support font-semibold text-text-secondary">
                    <tr>
                      <th className="w-10 px-3 py-2"><span className="sr-only">Select</span></th>
                      <th className="px-3 py-2">Month</th>
                      <th className="px-3 py-2 text-right">Billed</th>
                      <th className="px-3 py-2 text-right">Paid</th>
                      <th className="px-3 py-2 text-right">Remaining</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {monthRows.map((m) => {
                      const id = String(m.month_id);
                      const remain = Number(m.remain);
                      return (
                        <tr key={id}>
                          <td className="px-3 py-2">
                            <Checkbox
                              aria-label={`Pay ${m.month}`}
                              checked={months.includes(id)}
                              disabled={remain <= 0}
                              onCheckedChange={(v) => toggleMonth(id, v === true)}
                            />
                          </td>
                          <td className="px-3 py-2 font-medium">{m.month}</td>
                          <td className="px-3 py-2 text-right">{fmtCurrency(Number(m.bk))}</td>
                          <td className="px-3 py-2 text-right text-success-fg">{fmtCurrency(Number(m.paid))}</td>
                          <td className="px-3 py-2 text-right font-semibold">
                            {remain > 0 ? fmtCurrency(remain) : <span className="inline-flex items-center gap-1 text-success-fg"><CheckCircle2 className="size-3.5" />Paid</span>}
                          </td>
                        </tr>
                      );
                    })}
                    {monthRows.length === 0 && (
                      <tr><td colSpan={5} className="px-3 py-4 text-center text-text-secondary">No fee structure is set for this student.</td></tr>
                    )}
                  </tbody>
                </table>
              </div>
            </section>

            <section aria-label="Fee heads">
              <h3 className="mb-2 text-sm font-semibold text-navy">Amount per fee head</h3>
              {heads.length === 0 ? (
                <p className="rounded-control border border-border bg-background/60 p-3 text-sm text-text-secondary">Nothing is due for the ticked months.</p>
              ) : (
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  {heads.map((h) => (
                    <Field key={h.key} label={h.title} helper={h.key === 'previous_fees' ? `Due ${fmtCurrency(h.due)} · pay in full or enter 0` : `Due ${fmtCurrency(h.due)}`}>
                      {(a) => (
                        <Input
                          {...a}
                          type="number"
                          min={0}
                          max={h.due}
                          step={1}
                          value={amounts[h.key] ?? ''}
                          onChange={(e) => setAmounts((p) => ({ ...p, [h.key]: e.target.value }))}
                        />
                      )}
                    </Field>
                  ))}
                </div>
              )}
              {overDue && <p className="mt-2 text-support text-danger-fg">An amount is more than what is due. Lower it before saving.</p>}
            </section>

            <section aria-label="Payment" className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <Field label="Discount (₹)" helper={dues.fees_waiver ? 'Waiver pre-filled' : undefined}>
                {(a) => <Input {...a} type="number" min={0} step={1} value={discount} onChange={(e) => setDiscount(e.target.value)} />}
              </Field>
              <Field label="Fine (₹)">
                {(a) => <Input {...a} type="number" min={0} step={1} value={fine} onChange={(e) => setFine(e.target.value)} />}
              </Field>
              <Field label="Payment mode" required>
                {(a) => <Select id={a.id} value={mode} onValueChange={setMode} options={modes.map((m) => ({ value: m, label: m }))} />}
              </Field>
              <Field label="Receipt date" required>
                {(a) => <DatePicker id={a.id} value={date} onValueChange={setDate} />}
              </Field>
            </section>

            {needsBank && (
              <section aria-label="Bank details" className="grid grid-cols-2 gap-3 rounded-control border border-border bg-background/60 p-3 sm:grid-cols-4">
                <Field label={mode === 'NACH' ? 'Reference no' : `${mode} no`}>
                  {(a) => <Input {...a} value={chequeNo} onChange={(e) => setChequeNo(e.target.value)} />}
                </Field>
                <Field label="Bank">
                  {(a) => (
                    <Select
                      id={a.id}
                      value={bankName}
                      onValueChange={setBankName}
                      options={(dues.bank_data ?? []).map((b) => ({ value: b.bank_name, label: b.bank_name }))}
                    />
                  )}
                </Field>
                <Field label="Branch">
                  {(a) => <Input {...a} value={bankBranch} onChange={(e) => setBankBranch(e.target.value)} />}
                </Field>
                <Field label={`${mode} date`}>
                  {(a) => <DatePicker id={a.id} value={chequeDate} onValueChange={setChequeDate} />}
                </Field>
              </section>
            )}

            <Field label="Remarks">
              {(a) => <Input {...a} value={remarks} onChange={(e) => setRemarks(e.target.value)} placeholder="Optional note" />}
            </Field>

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-3">
              <p className="text-sm text-text-secondary">
                Heads {fmtCurrency(headsTotal)} − discount {fmtCurrency(disc)} + fine {fmtCurrency(fineAmt)} ={' '}
                <strong className="text-base text-navy">{fmtCurrency(net)}</strong>
              </p>
              <div className="flex gap-2">
                <Button type="button" variant="outline" onClick={onClose}>Cancel</Button>
                <Button type="submit" loading={saving} disabled={headsTotal <= 0}>Save receipt</Button>
              </div>
            </div>
          </form>
        ) : null}
      </DialogContent>
    </Dialog>
  );
}
