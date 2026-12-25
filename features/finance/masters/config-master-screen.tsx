'use client';
import * as React from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Pencil, Plus } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { useLive } from '@/hooks/use-live';
import {
  deleteFeesConfig,
  fetchFeesConfigs,
  storeFeesConfig,
  updateFeesConfig,
  type FeesConfigRow,
} from '@/services/fees-masters';
import { toast } from '@/stores/toast-store';
import { DeleteButton, TableShell, type CustomProps } from './shared';

export function LiveFeesConfigMasterScreen(_props: CustomProps) {
  const qc = useQueryClient();
  const { ready, institute_id, syear } = useLive();
  const q = useQuery({
    queryKey: ['live', 'fees-m-config', institute_id, syear],
    queryFn: fetchFeesConfigs,
    enabled: ready,
  });
  const rows = q.data ?? [];
  const [open, setOpen] = React.useState(false);
  const [editing, setEditing] = React.useState<FeesConfigRow | null>(null);
  const [saving, setSaving] = React.useState(false);
  const [form, setForm] = React.useState({
    institute_name: '',
    late_fees_amount: '0',
    send_sms: '0',
    send_email: '0',
    fees_receipt_template: 'A5',
    fees_bank_challan_template: 'Standard',
    pan_no: '',
    account_to_be_credited: '',
    fees_receipt_note: '',
  });

  const openModal = (row: FeesConfigRow | null) => {
    setEditing(row);
    setForm({
      institute_name: row?.institute_name ?? '',
      late_fees_amount: String(row?.late_fees_amount ?? 0),
      send_sms: String(row?.send_sms ?? '0'),
      send_email: String(row?.send_email ?? '0'),
      fees_receipt_template: row?.fees_receipt_template ?? 'A5',
      fees_bank_challan_template: row?.fees_bank_challan_template ?? 'Standard',
      pan_no: row?.pan_no ?? '',
      account_to_be_credited: row?.account_to_be_credited ?? '',
      fees_receipt_note: row?.fees_receipt_note ?? '',
    });
    setOpen(true);
  };

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = { ...form, late_fees_amount: Number(form.late_fees_amount) || 0 };
      if (editing) {
        const res = await updateFeesConfig(editing.id, payload);
        toast.success('Updated', res.message);
      } else {
        const res = await storeFeesConfig(payload);
        toast.success('Saved', res.message);
      }
      setOpen(false);
      qc.invalidateQueries({ queryKey: ['live', 'fees-m-config'] });
    } catch (err) {
      toast.error('Failed', (err as Error).message);
    } finally {
      setSaving(false);
    }
  };

  const remove = async (id: number) => {
    try {
      const res = await deleteFeesConfig(id);
      toast.success('Deleted', res.message);
      qc.invalidateQueries({ queryKey: ['live', 'fees-m-config'] });
    } catch (err) {
      toast.error('Failed', (err as Error).message);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <p className="text-sm text-text-secondary">Configure receipt templates, late fee amount, SMS/Email alerts and bank credit account.</p>
        <Button size="sm" onClick={() => openModal(null)}><Plus className="size-3.5" />Add Config</Button>
      </div>
      <TableShell loading={!ready || q.isLoading} empty={rows.length === 0} emptyText="No Fees Config found.">
        <table className="w-full min-w-[48.75rem] text-left text-sm tabular">
          <thead className="border-b border-border bg-background text-support font-semibold text-text-secondary">
            <tr>
              <th className="px-4 py-2.5">Institute Name</th>
              <th className="px-4 py-2.5 text-right">Late Fee (₹)</th>
              <th className="px-4 py-2.5">Receipt Template</th>
              <th className="px-4 py-2.5">SMS / Email</th>
              <th className="px-4 py-2.5">PAN No</th>
              <th className="px-4 py-2.5">Account Credited</th>
              <th className="px-4 py-2.5 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {rows.map((r) => (
              <tr key={r.id} className="hover:bg-background/60">
                <td className="px-4 py-2.5 font-medium text-navy">{r.institute_name || '-'}</td>
                <td className="px-4 py-2.5 text-right">₹{Number(r.late_fees_amount ?? 0).toLocaleString()}</td>
                <td className="px-4 py-2.5"><Badge variant="info">{r.fees_receipt_template || 'Default'}</Badge></td>
                <td className="px-4 py-2.5 text-text-secondary">SMS: {r.send_sms === '1' ? 'Yes' : 'No'} · Email: {r.send_email === '1' ? 'Yes' : 'No'}</td>
                <td className="px-4 py-2.5">{r.pan_no || '-'}</td>
                <td className="px-4 py-2.5">{r.account_to_be_credited || '-'}</td>
                <td className="px-4 py-2.5 text-right">
                  <div className="inline-flex gap-1">
                    <Button size="sm" variant="ghost" onClick={() => openModal(r)}><Pencil className="size-3.5" /></Button>
                    <DeleteButton what="fees configuration" onConfirm={() => remove(r.id)} />
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </TableShell>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent title={editing ? 'Edit Fees Config' : 'Add Fees Config'} size="md">
          <form onSubmit={save} className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <Field label="Institute Name">
                {(a) => <Input {...a} value={form.institute_name} onChange={(e) => setForm({ ...form, institute_name: e.target.value })} />}
              </Field>
              <Field label="Late Fees Amount (₹)">
                {(a) => <Input {...a} type="number" min={0} value={form.late_fees_amount} onChange={(e) => setForm({ ...form, late_fees_amount: e.target.value })} />}
              </Field>
              <Field label="Send SMS">
                {(a) => <Select id={a.id} value={form.send_sms} onValueChange={(v) => setForm({ ...form, send_sms: v })} options={[{ value: '1', label: 'Yes' }, { value: '0', label: 'No' }]} />}
              </Field>
              <Field label="Send Email">
                {(a) => <Select id={a.id} value={form.send_email} onValueChange={(v) => setForm({ ...form, send_email: v })} options={[{ value: '1', label: 'Yes' }, { value: '0', label: 'No' }]} />}
              </Field>
              <Field label="Receipt Template">
                {(a) => <Input {...a} value={form.fees_receipt_template} onChange={(e) => setForm({ ...form, fees_receipt_template: e.target.value })} />}
              </Field>
              <Field label="Bank Challan Template">
                {(a) => <Input {...a} value={form.fees_bank_challan_template} onChange={(e) => setForm({ ...form, fees_bank_challan_template: e.target.value })} />}
              </Field>
              <Field label="PAN No">
                {(a) => <Input {...a} value={form.pan_no} onChange={(e) => setForm({ ...form, pan_no: e.target.value })} />}
              </Field>
              <Field label="Account To Be Credited">
                {(a) => <Input {...a} value={form.account_to_be_credited} onChange={(e) => setForm({ ...form, account_to_be_credited: e.target.value })} />}
              </Field>
            </div>
            <Field label="Receipt Note">
              {(a) => <Input {...a} value={form.fees_receipt_note} onChange={(e) => setForm({ ...form, fees_receipt_note: e.target.value })} />}
            </Field>
            <div className="flex justify-end gap-2 border-t border-border pt-3">
              <Button type="button" variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
              <Button type="submit" loading={saving}>Save</Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
