'use client';
import * as React from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Pencil, Plus, Search } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { useLive } from '@/hooks/use-live';
import { deleteBank, fetchBanks, storeBank, updateBank, type BankMasterRow } from '@/services/fees-masters';
import { toast } from '@/stores/toast-store';
import { DeleteButton, TableShell, type CustomProps } from './shared';

export function LiveBankMasterScreen(_props: CustomProps) {
  const qc = useQueryClient();
  const { ready } = useLive();
  const [search, setSearch] = React.useState('');
  const [appliedQ, setAppliedQ] = React.useState('');
  const q = useQuery({ queryKey: ['live', 'fees-m-banks', appliedQ], queryFn: () => fetchBanks(appliedQ), enabled: ready });
  const rows = q.data ?? [];

  const [open, setOpen] = React.useState(false);
  const [editing, setEditing] = React.useState<BankMasterRow | null>(null);
  const [bankName, setBankName] = React.useState('');
  const [saving, setSaving] = React.useState(false);

  const openModal = (row: BankMasterRow | null) => {
    setEditing(row);
    setBankName(row?.bank_name ?? '');
    setOpen(true);
  };

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      if (editing) {
        const res = await updateBank(editing.id, { bank_name: bankName });
        toast.success('Updated', res.message);
      } else {
        const res = await storeBank({ bank_name: bankName });
        toast.success('Added', res.message);
      }
      setOpen(false);
      qc.invalidateQueries({ queryKey: ['live', 'fees-m-banks'] });
    } catch (err) {
      toast.error('Failed', (err as Error).message);
    } finally {
      setSaving(false);
    }
  };

  const remove = async (id: number) => {
    try {
      const res = await deleteBank(id);
      toast.success('Deleted', res.message);
      qc.invalidateQueries({ queryKey: ['live', 'fees-m-banks'] });
    } catch (err) {
      toast.error('Failed', (err as Error).message);
    }
  };

  return (
    <div className="space-y-4">
      <Card className="flex flex-wrap items-center justify-between gap-3 p-3.5">
        <form onSubmit={(e) => { e.preventDefault(); setAppliedQ(search.trim()); }} className="flex items-center gap-2">
          <Input className="w-64" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search bank name..." />
          <Button type="submit" size="sm"><Search className="size-3.5" />Search</Button>
        </form>
        <Button size="sm" onClick={() => openModal(null)}><Plus className="size-3.5" />Add Bank</Button>
      </Card>
      <TableShell loading={!ready || q.isLoading} empty={rows.length === 0} emptyText="No banks found.">
        <table className="w-full min-w-[26.25rem] text-left text-sm tabular">
          <thead className="border-b border-border bg-background text-support font-semibold text-text-secondary">
            <tr>
              <th className="px-4 py-2.5">Bank Name</th>
              <th className="px-4 py-2.5 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {rows.map((r) => (
              <tr key={r.id} className="hover:bg-background/60">
                <td className="px-4 py-2.5 font-medium text-navy">{r.bank_name}</td>
                <td className="px-4 py-2.5 text-right">
                  <div className="inline-flex gap-1">
                    <Button size="sm" variant="ghost" onClick={() => openModal(r)}><Pencil className="size-3.5" /></Button>
                    <DeleteButton what="bank" onConfirm={() => remove(r.id)} />
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </TableShell>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent title={editing ? 'Edit Bank' : 'Add Bank'} size="sm">
          <form onSubmit={save} className="space-y-3">
            <Field label="Bank Name" required>
              {(a) => <Input {...a} required value={bankName} onChange={(e) => setBankName(e.target.value)} />}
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
