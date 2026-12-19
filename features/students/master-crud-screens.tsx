'use client';
import * as React from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { ConfirmDialog, Dialog, DialogContent } from '@/components/ui/dialog';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import { useLive } from '@/hooks/use-live';
import { useLazyVisible } from '@/components/ui/lazy-section';
import { toast } from '@/stores/toast-store';
import {
  createHouse,
  createQuota,
  deleteHouse,
  deleteQuota,
  fetchHouses,
  fetchQuotas,
  updateHouse,
  updateQuota,
} from '@/services/students';

interface MasterRow {
  id: number;
  name: string;
  sort_order: number | null;
}

interface MasterSpec {
  key: string;
  noun: string;
  fieldLabel: string;
  placeholder: string;
  list: () => Promise<MasterRow[]>;
  create: (name: string, sortOrder?: number) => Promise<{ message: string }>;
  update: (id: number, name: string, sortOrder?: number) => Promise<{ message: string }>;
  remove: (id: number) => Promise<{ message: string }>;
}

const QUOTA_SPEC: MasterSpec = {
  key: 'quotas',
  noun: 'Student quota',
  fieldLabel: 'Quota title',
  placeholder: 'e.g. Management Quota',
  list: async () => (await fetchQuotas()).map((q) => ({ id: q.id, name: q.title, sort_order: q.sort_order })),
  create: (title, sort_order) => createQuota({ title, sort_order }),
  update: (id, title, sort_order) => updateQuota(id, { title, sort_order }),
  remove: (id) => deleteQuota(id),
};

const HOUSE_SPEC: MasterSpec = {
  key: 'houses',
  noun: 'House',
  fieldLabel: 'House name',
  placeholder: 'e.g. Sapphire House',
  list: async () => (await fetchHouses()).map((h) => ({ id: h.id, name: h.house_name, sort_order: h.sort_order })),
  create: (house_name, sort_order) => createHouse({ house_name, sort_order }),
  update: (id, house_name, sort_order) => updateHouse(id, { house_name, sort_order }),
  remove: (id) => deleteHouse(id),
};

function MasterCrudScreen({ spec }: { spec: MasterSpec }) {
  const qc = useQueryClient();
  const { ready, institute_id, syear } = useLive();

  const [editing, setEditing] = React.useState<MasterRow | 'new' | null>(null);
  const [deleting, setDeleting] = React.useState<MasterRow | null>(null);
  const [name, setName] = React.useState('');
  const [sortOrder, setSortOrder] = React.useState('');
  const [saving, setSaving] = React.useState(false);
  const hostRef = React.useRef<HTMLDivElement>(null);
  const visible = useLazyVisible(hostRef);

  const q = useQuery({
    queryKey: ['live', 'student-master', spec.key, institute_id, syear],
    queryFn: spec.list,
    enabled: ready && visible,
  });

  const openModal = (row: MasterRow | 'new') => {
    setEditing(row);
    if (row === 'new') {
      setName('');
      setSortOrder(String((q.data?.length ?? 0) + 1));
    } else {
      setName(row.name);
      setSortOrder(row.sort_order !== null ? String(row.sort_order) : '');
    }
  };

  const invalidate = () => {
    q.refetch();
    qc.invalidateQueries({ queryKey: ['live', 'lookups', 'academics'] });
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const orderVal = sortOrder !== '' ? Number(sortOrder) : undefined;
      const res = editing === 'new' ? await spec.create(name, orderVal) : await spec.update((editing as MasterRow).id, name, orderVal);
      toast.success(res.message);
      setEditing(null);
      invalidate();
    } catch (err) {
      toast.error('Save failed', (err as Error).message);
    } finally {
      setSaving(false);
    }
  };

  const confirmDelete = async () => {
    if (!deleting) return;
    setSaving(true);
    try {
      const res = await spec.remove(deleting.id);
      toast.success(res.message);
      setDeleting(null);
      invalidate();
    } catch (err) {
      toast.error('Delete failed', (err as Error).message);
    } finally {
      setSaving(false);
    }
  };

  const rows = q.data ?? [];

  return (
    <div ref={hostRef} className="space-y-4">
      <div className="flex items-center justify-between">
        <p className="text-sm text-text-secondary">{rows.length} {spec.noun.toLowerCase()}(s) configured</p>
        <Button onClick={() => openModal('new')}>
          <Plus className="size-4" />
          Add {spec.noun.toLowerCase()}
        </Button>
      </div>

      <Card className="overflow-hidden">
        {!visible || q.isLoading ? (
          <div className="p-4"><Skeleton className="h-44 w-full" /></div>
        ) : rows.length === 0 ? (
          <p className="px-5 py-10 text-center text-sm text-text-secondary">No {spec.noun.toLowerCase()} records found yet.</p>
        ) : (
          <table className="w-full text-left text-sm">
            <thead className="border-b border-border bg-background text-support font-semibold text-text-secondary">
              <tr>
                <th className="w-24 px-4 py-2.5">Order</th>
                <th className="px-4 py-2.5">{spec.fieldLabel}</th>
                <th className="w-32 px-4 py-2.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {rows.map((r) => (
                <tr key={r.id}>
                  <td className="px-4 py-2.5 tabular text-text-secondary">{r.sort_order ?? '-'}</td>
                  <td className="px-4 py-2.5 font-medium text-foreground">{r.name}</td>
                  <td className="px-4 py-2.5 text-right">
                    <div className="inline-flex gap-1">
                      <Button variant="ghost" size="icon-sm" aria-label={`Edit ${r.name}`} onClick={() => openModal(r)}>
                        <Pencil className="size-4" />
                      </Button>
                      <Button variant="ghost" size="icon-sm" aria-label={`Delete ${r.name}`} onClick={() => setDeleting(r)}>
                        <Trash2 className="size-4 text-danger" />
                      </Button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Card>

      <Dialog open={editing !== null} onOpenChange={(o) => !o && setEditing(null)}>
        <DialogContent title={editing === 'new' ? `Add ${spec.noun}` : `Edit ${spec.noun}`} size="sm">
          <form onSubmit={submit} className="space-y-4">
            <Field label={spec.fieldLabel} required>
              {(a) => <Input {...a} required value={name} onChange={(e) => setName(e.target.value)} placeholder={spec.placeholder} />}
            </Field>
            <Field label="Sort order">
              {(a) => <Input {...a} type="number" min={0} value={sortOrder} onChange={(e) => setSortOrder(e.target.value)} />}
            </Field>
            <div className="flex justify-end gap-2 border-t border-border pt-4">
              <Button type="button" variant="outline" onClick={() => setEditing(null)}>Cancel</Button>
              <Button type="submit" loading={saving}>Save</Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={deleting !== null}
        onOpenChange={(o) => !o && setDeleting(null)}
        destructive
        title={`Delete ${deleting?.name}?`}
        description="This will remove the record from the institute master list."
        confirmLabel="Delete"
        onConfirm={confirmDelete}
      />
    </div>
  );
}

export function StudentQuotaScreen() {
  return <MasterCrudScreen spec={QUOTA_SPEC} />;
}

export function StudentHouseScreen() {
  return <MasterCrudScreen spec={HOUSE_SPEC} />;
}
