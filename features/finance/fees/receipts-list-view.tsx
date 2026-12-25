'use client';
import * as React from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Ban, Printer, Search } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { LazySection } from '@/components/ui/lazy-section';
import { Select } from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import type { CustomProps } from '@/features/engine/types';
import { useLive } from '@/hooks/use-live';
import {
  cancelFeeReceipt,
  fetchFeeReceiptDetail,
  fetchFeeReceipts,
  type FeeReceiptPrintData,
  type FeeReceiptRow,
} from '@/services/fees';
import { toast } from '@/stores/toast-store';
import { LegacyFeeReceiptModal } from '../shared/receipt-modal';

function ReceiptsListView({ modeFilter, allowCancel }: { modeFilter?: string; allowCancel?: boolean }) {
  const qc = useQueryClient();
  const { ready, institute_id, syear } = useLive();
  const [search, setSearch] = React.useState('');
  const [appliedQ, setAppliedQ] = React.useState('');
  const [cancelling, setCancelling] = React.useState<FeeReceiptRow | null>(null);
  const [printing, setPrinting] = React.useState<FeeReceiptPrintData | null>(null);
  const [loadingId, setLoadingId] = React.useState<number | null>(null);
  const [cancelType, setCancelType] = React.useState('Wrong Transaction');
  const [remark, setRemark] = React.useState('');
  const [saving, setSaving] = React.useState(false);

  const openPrint = async (id: number) => {
    setLoadingId(id);
    try {
      const data = await fetchFeeReceiptDetail(id);
      setPrinting(data);
    } catch (err) {
      toast.error('Failed to load receipt', (err as Error).message);
    } finally {
      setLoadingId(null);
    }
  };

  const q = useQuery({
    queryKey: ['live', 'fees-receipts', institute_id, syear, modeFilter ?? '', appliedQ],
    queryFn: () => fetchFeeReceipts({ payment_mode: modeFilter, q: appliedQ || undefined }),
    enabled: ready,
    staleTime: 20_000,
  });

  const rows = q.data ?? [];

  const submitCancel = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!cancelling) return;
    setSaving(true);
    try {
      const res = await cancelFeeReceipt({ receipt_id: cancelling.id, cancel_type: cancelType, cancel_remark: remark });
      toast.success('Cancelled', res.message);
      setCancelling(null);
      setRemark('');
      qc.invalidateQueries({ queryKey: ['live', 'fees-receipts'] });
      qc.invalidateQueries({ queryKey: ['live', 'fees-students'] });
    } catch (err) {
      toast.error('Failed', (err as Error).message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-4">
      <Card className="p-3.5">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            setAppliedQ(search);
          }}
          className="flex flex-wrap items-center justify-between gap-2"
        >
          <div className="flex min-w-[15rem] flex-1 max-w-md gap-2">
            <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search receipt no, student, enrolment..." />
            <Button type="submit" size="sm"><Search className="size-3.5" />Search</Button>
          </div>
          <Badge variant="neutral" className="tabular">{rows.length} receipts</Badge>
        </form>
      </Card>

      <LazySection minHeight={240}>
        <Card className="overflow-hidden">
          {!ready || q.isLoading ? (
            <div className="space-y-2 p-4">{Array.from({ length: 5 }).map((_, i) => <Skeleton key={i} className="h-10 w-full" />)}</div>
          ) : rows.length === 0 ? (
            <p className="p-8 text-center text-sm text-text-secondary">No receipts found.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[47.5rem] text-left text-sm tabular">
                <thead className="border-b border-border bg-background text-support font-semibold text-text-secondary">
                  <tr>
                    <th className="px-4 py-2.5">Receipt No</th>
                    <th className="px-4 py-2.5">Enrolment</th>
                    <th className="px-4 py-2.5">Student</th>
                    <th className="px-4 py-2.5">Semester</th>
                    <th className="px-4 py-2.5">Mode</th>
                    <th className="px-4 py-2.5">Date</th>
                    <th className="px-4 py-2.5 text-right">Amount</th>
                    <th className="px-4 py-2.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {rows.map((r) => (
                    <tr key={r.id} className="hover:bg-background/60">
                      <td className="px-4 py-2.5 font-medium text-navy">#{r.receipt_no}</td>
                      <td className="px-4 py-2.5">{r.enrollment_no || '-'}</td>
                      <td className="px-4 py-2.5 font-medium">{r.student_name}</td>
                      <td className="px-4 py-2.5 text-text-secondary">{r.standard_name || '-'}</td>
                      <td className="px-4 py-2.5"><Badge variant="info">{r.payment_mode}</Badge></td>
                      <td className="px-4 py-2.5">{r.receiptdate}</td>
                      <td className="px-4 py-2.5 text-right font-semibold">₹{r.amount.toLocaleString()}</td>
                      <td className="px-4 py-2.5 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <Button size="sm" variant="outline" loading={loadingId === r.id} onClick={() => openPrint(r.id)}>
                            <Printer className="size-3.5" />
                            Receipt
                          </Button>
                          {allowCancel && (
                            <Button size="sm" variant="outline" onClick={() => setCancelling(r)}>
                              <Ban className="size-3.5 text-danger-fg" />
                              Cancel
                            </Button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      </LazySection>

      <Dialog open={cancelling !== null} onOpenChange={(o) => !o && setCancelling(null)}>
        <DialogContent title={`Cancel Receipt #${cancelling?.receipt_no ?? ''}`} size="sm">
          <form onSubmit={submitCancel} className="space-y-3">
            <Field label="Cancel Type" required>
              {(a) => (
                <Select
                  id={a.id}
                  value={cancelType}
                  onValueChange={setCancelType}
                  options={[
                    { value: 'Wrong Transaction', label: 'Wrong Transaction' },
                    { value: 'Cheque Return', label: 'Cheque Return' },
                    { value: 'Admission Cancel', label: 'Admission Cancel' },
                    { value: 'Refund', label: 'Refund' },
                  ]}
                />
              )}
            </Field>
            <Field label="Cancellation Reason" required>
              {(a) => <Input {...a} required maxLength={100} value={remark} onChange={(e) => setRemark(e.target.value)} placeholder="e.g. Cheque bounced / Duplicate entry" />}
            </Field>
            <div className="flex justify-end gap-2 border-t border-border pt-3">
              <Button type="button" variant="outline" onClick={() => setCancelling(null)}>Close</Button>
              <Button type="submit" loading={saving}>Confirm Cancel</Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      <LegacyFeeReceiptModal receipt={printing} onClose={() => setPrinting(null)} />
    </div>
  );
}

export const LiveOnlineFeesScreen = (_p: CustomProps) => <ReceiptsListView modeFilter="Online" />;
export const LiveFeesCancelScreen = (_p: CustomProps) => <ReceiptsListView allowCancel />;
