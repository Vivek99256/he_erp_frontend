'use client';
import * as React from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, CreditCard, ExternalLink, Plus } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { useLive } from '@/hooks/use-live';
import {
  deletePaymentGateway,
  fetchPaymentGateways,
  storePaymentGateway,
} from '@/services/fees-masters';
import { toast } from '@/stores/toast-store';
import { DeleteButton, TableShell, type CustomProps } from './shared';

type BankKey = 'hdfc' | 'aggre_pay' | 'axis' | 'icici' | 'razorpay' | 'payphi';

const GATEWAYS: { key: BankKey; name: string; subtitle: string }[] = [
  { key: 'hdfc', name: 'HDFC', subtitle: 'CCAvenue / HDFC Payment Gateway' },
  { key: 'aggre_pay', name: 'Aggre Pay', subtitle: 'AggrePay API & Salt Integration' },
  { key: 'axis', name: 'AXIS', subtitle: 'Axis Bank EasyPay Gateway' },
  { key: 'icici', name: 'ICICI', subtitle: 'ICICI Eazypay Gateway' },
  { key: 'razorpay', name: 'Razorpay', subtitle: 'Razorpay Key ID & Secret' },
  { key: 'payphi', name: 'Pay Phi', subtitle: 'PayPhi Merchant Integration' },
];

export function LivePaymentGatewayScreen(_props: CustomProps) {
  const qc = useQueryClient();
  const { ready, institute_id, syear } = useLive();
  const q = useQuery({
    queryKey: ['live', 'fees-m-pg', institute_id, syear],
    queryFn: fetchPaymentGateways,
    enabled: ready,
  });
  const rows = q.data ?? [];

  const [open, setOpen] = React.useState(false);
  const [selectedBank, setSelectedBank] = React.useState<BankKey | null>(null);
  const [saving, setSaving] = React.useState(false);
  const [fields, setFields] = React.useState<Record<string, string>>({
    fees_type: 'Tuition Fees',
    merchant_id: '',
    account_name: '',
    access_code: '',
    working_code: '',
    enc_key: '',
    encryption_key: '',
    checksum_key: '',
    cid: '',
    api_key: '',
    salt_key: '',
    key: '',
  });

  const openModal = () => {
    setSelectedBank(null);
    setFields({
      fees_type: 'Tuition Fees',
      merchant_id: '',
      account_name: '',
      access_code: '',
      working_code: '',
      enc_key: '',
      encryption_key: '',
      checksum_key: '',
      cid: '',
      api_key: '',
      salt_key: '',
      key: '',
    });
    setOpen(true);
  };

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedBank) return;
    setSaving(true);
    try {
      const res = await storePaymentGateway({ ...fields, map_company: selectedBank });
      toast.success('Saved', res.message);
      setOpen(false);
      qc.invalidateQueries({ queryKey: ['live', 'fees-m-pg'] });
    } catch (err) {
      toast.error('Failed', (err as Error).message);
    } finally {
      setSaving(false);
    }
  };

  const remove = async (id: number) => {
    try {
      const res = await deletePaymentGateway(id);
      toast.success('Deleted', res.message);
      qc.invalidateQueries({ queryKey: ['live', 'fees-m-pg'] });
    } catch (err) {
      toast.error('Failed', (err as Error).message);
    }
  };

  const setVal = (k: string, v: string) => setFields((p) => ({ ...p, [k]: v }));

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <p className="text-sm text-text-secondary">
          Online Fees Setting — configure bank payment gateway mapping (HDFC, Aggre Pay, AXIS, ICICI, Razorpay, Pay Phi).
        </p>
        {rows.length === 0 && (
          <Button size="sm" onClick={openModal}>
            <Plus className="size-3.5" />
            Add New
          </Button>
        )}
      </div>

      <TableShell loading={!ready || q.isLoading} empty={rows.length === 0} emptyText="No payment gateway configured yet. Click Add New to select a bank.">
        <table className="w-full min-w-[40rem] text-left text-sm tabular">
          <thead className="border-b border-border bg-background text-support font-semibold text-text-secondary">
            <tr>
              <th className="px-4 py-2.5">Sr No</th>
              <th className="px-4 py-2.5">Syear</th>
              <th className="px-4 py-2.5">Bank Name</th>
              <th className="px-4 py-2.5">Fees Type</th>
              <th className="px-4 py-2.5">Link</th>
              <th className="px-4 py-2.5 text-right">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {rows.map((r, i) => (
              <tr key={r.id} className="hover:bg-background/60">
                <td className="px-4 py-2.5 font-medium">{i + 1}</td>
                <td className="px-4 py-2.5">{r.syear}</td>
                <td className="px-4 py-2.5 font-semibold text-navy">
                  <Badge variant="info">{r.bank_name}</Badge>
                </td>
                <td className="px-4 py-2.5">{r.fees_type}</td>
                <td className="px-4 py-2.5">
                  <a
                    href="/modules/6/operations?tab=160"
                    className="inline-flex items-center gap-1 text-primary hover:underline"
                  >
                    Online Fees Link
                    <ExternalLink className="size-3" />
                  </a>
                </td>
                <td className="px-4 py-2.5 text-right">
                  <DeleteButton what="payment gateway" onConfirm={() => remove(r.id)} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </TableShell>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent
          title={selectedBank ? `Configure ${GATEWAYS.find((g) => g.key === selectedBank)?.name}` : 'Select Bank'}
          size="md"
        >
          {!selectedBank ? (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {GATEWAYS.map((g) => (
                <Card
                  key={g.key}
                  className="cursor-pointer p-4 transition-colors hover:border-primary hover:bg-primary-soft/30"
                  onClick={() => setSelectedBank(g.key)}
                >
                  <div className="flex items-center gap-3">
                    <span className="flex size-10 items-center justify-center rounded-control bg-primary-soft text-primary">
                      <CreditCard className="size-5" />
                    </span>
                    <div>
                      <p className="font-semibold text-navy">{g.name}</p>
                      <p className="text-xs text-text-secondary">{g.subtitle}</p>
                    </div>
                  </div>
                </Card>
              ))}
            </div>
          ) : (
            <form onSubmit={save} className="space-y-3">
              <Field label="Fees Type">
                {(a) => (
                  <Select
                    id={a.id}
                    value={fields.fees_type}
                    onValueChange={(v) => setVal('fees_type', v)}
                    options={[
                      { value: 'Tuition Fees', label: 'Tuition Fees' },
                      { value: 'Other Fees', label: 'Other Fees' },
                      { value: 'All Fees', label: 'All Fees' },
                    ]}
                  />
                )}
              </Field>

              {selectedBank === 'hdfc' && (
                <div className="grid grid-cols-2 gap-3">
                  <Field label="Merchant ID" required>{(a) => <Input {...a} required value={fields.merchant_id} onChange={(e) => setVal('merchant_id', e.target.value)} />}</Field>
                  <Field label="Account Name" required>{(a) => <Input {...a} required value={fields.account_name} onChange={(e) => setVal('account_name', e.target.value)} />}</Field>
                  <Field label="Access Code" required>{(a) => <Input {...a} required value={fields.access_code} onChange={(e) => setVal('access_code', e.target.value)} />}</Field>
                  <Field label="Working Code" required>{(a) => <Input {...a} required value={fields.working_code} onChange={(e) => setVal('working_code', e.target.value)} />}</Field>
                </div>
              )}

              {selectedBank === 'icici' && (
                <div className="grid grid-cols-2 gap-3">
                  <Field label="Merchant ID" required>{(a) => <Input {...a} required value={fields.merchant_id} onChange={(e) => setVal('merchant_id', e.target.value)} />}</Field>
                  <Field label="Encryption Key" required>{(a) => <Input {...a} required value={fields.enc_key} onChange={(e) => setVal('enc_key', e.target.value)} />}</Field>
                </div>
              )}

              {selectedBank === 'axis' && (
                <div className="grid grid-cols-2 gap-3">
                  <Field label="Encryption Key" required>{(a) => <Input {...a} required value={fields.encryption_key} onChange={(e) => setVal('encryption_key', e.target.value)} />}</Field>
                  <Field label="Checksum Key" required>{(a) => <Input {...a} required value={fields.checksum_key} onChange={(e) => setVal('checksum_key', e.target.value)} />}</Field>
                  <Field label="CID" required>{(a) => <Input {...a} required value={fields.cid} onChange={(e) => setVal('cid', e.target.value)} />}</Field>
                </div>
              )}

              {selectedBank === 'aggre_pay' && (
                <div className="grid grid-cols-2 gap-3">
                  <Field label="API Key" required>{(a) => <Input {...a} required value={fields.api_key} onChange={(e) => setVal('api_key', e.target.value)} />}</Field>
                  <Field label="Salt Key" required>{(a) => <Input {...a} required value={fields.salt_key} onChange={(e) => setVal('salt_key', e.target.value)} />}</Field>
                </div>
              )}

              {selectedBank === 'razorpay' && (
                <div className="grid grid-cols-2 gap-3">
                  <Field label="Key ID" required>{(a) => <Input {...a} required value={fields.merchant_id} onChange={(e) => setVal('merchant_id', e.target.value)} />}</Field>
                  <Field label="Key Secret" required>{(a) => <Input {...a} required value={fields.enc_key} onChange={(e) => setVal('enc_key', e.target.value)} />}</Field>
                </div>
              )}

              {selectedBank === 'payphi' && (
                <div className="grid grid-cols-2 gap-3">
                  <Field label="Merchant ID" required>{(a) => <Input {...a} required value={fields.merchant_id} onChange={(e) => setVal('merchant_id', e.target.value)} />}</Field>
                  <Field label="Key" required>{(a) => <Input {...a} required value={fields.key} onChange={(e) => setVal('key', e.target.value)} />}</Field>
                </div>
              )}

              <div className="flex justify-between gap-2 border-t border-border pt-3">
                <Button type="button" variant="outline" onClick={() => setSelectedBank(null)}>
                  <ArrowLeft className="size-3.5" />
                  Back
                </Button>
                <div className="flex gap-2">
                  <Button type="button" variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
                  <Button type="submit" loading={saving}>Save</Button>
                </div>
              </div>
            </form>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
