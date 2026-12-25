'use client';
import * as React from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Pencil, Plus, Search, Trash2 } from 'lucide-react';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import { EmptyState, ErrorState } from '@/components/ui/states';
import { useLive } from '@/hooks/use-live';
import { ConfirmDelete } from '@/features/transport/master-screen';
import { fmtDate } from '@/lib/mock/gen';
import { deleteVisitor, fetchVisitors, saveVisitor, type HostelVisitor } from '@/services/hostel';
import { toast } from '@/stores/toast-store';

const blank = { name: '', contact: '', email: '', coming_from: '', to_meet: '', relation: '', meet_date: '', in_time: '', out_time: '' };
const hhmm = (t: string | null) => (t ? t : '-');

/** Visitor log (editable) and the visitor report (same data, read-only). */
export function HostelVisitorsScreen({ readOnly = false }: { readOnly?: boolean }) {
  const qc = useQueryClient();
  const { ready } = useLive();
  const [filters, setFilters] = React.useState({ from: '', to: '', q: '' });
  const [applied, setApplied] = React.useState(filters);
  const list = useQuery({
    queryKey: ['live', 'hostel-visitors', applied],
    queryFn: () => fetchVisitors({ from: applied.from || undefined, to: applied.to || undefined, q: applied.q.trim() || undefined }),
    enabled: ready,
  });
  const rows = list.data?.data ?? [];

  const [open, setOpen] = React.useState(false);
  const [editing, setEditing] = React.useState<HostelVisitor | null>(null);
  const [form, setForm] = React.useState(blank);
  const [saving, setSaving] = React.useState(false);
  const [removing, setRemoving] = React.useState<HostelVisitor | null>(null);
  const set = (k: keyof typeof blank) => (e: React.ChangeEvent<HTMLInputElement>) => setForm((s) => ({ ...s, [k]: e.target.value }));

  const openForm = (v: HostelVisitor | null) => {
    setEditing(v);
    setForm(v ? {
      name: v.name, contact: v.contact, email: v.email ?? '', coming_from: v.coming_from, to_meet: v.to_meet ?? '', relation: v.relation,
      meet_date: v.meet_date, in_time: v.in_time.padStart(5, '0'), out_time: v.out_time ? v.out_time.padStart(5, '0') : '',
    } : { ...blank, meet_date: new Date().toISOString().slice(0, 10) });
    setOpen(true);
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await saveVisitor(editing?.id ?? null, Object.fromEntries(Object.entries(form).map(([k, v]) => [k, v.trim()])));
      toast.success(editing ? 'Updated' : 'Added', res.message);
      setOpen(false);
      qc.invalidateQueries({ queryKey: ['live', 'hostel-visitors'] });
    } catch (err) {
      toast.error('Not saved', (err as Error).message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-4">
      <Card className="p-4">
        <form onSubmit={(e) => { e.preventDefault(); setApplied(filters); }} className="grid items-end gap-3 sm:grid-cols-2 lg:grid-cols-[10rem_10rem_1fr_auto_auto]">
          <Field label="From">{(a) => <Input {...a} type="date" value={filters.from} onChange={(e) => setFilters((s) => ({ ...s, from: e.target.value }))} />}</Field>
          <Field label="To">{(a) => <Input {...a} type="date" value={filters.to} onChange={(e) => setFilters((s) => ({ ...s, to: e.target.value }))} />}</Field>
          <Field label="Search">{(a) => <Input {...a} leading={<Search aria-hidden />} value={filters.q} onChange={(e) => setFilters((s) => ({ ...s, q: e.target.value }))} placeholder="Visitor, mobile, whom they met" />}</Field>
          <Button type="submit" variant="outline"><Search className="size-3.5" />Show</Button>
          {!readOnly && <Button type="button" onClick={() => openForm(null)}><Plus className="size-3.5" />Add visitor</Button>}
        </form>
      </Card>

      {list.data?.meta.truncated && <Alert variant="warning" title="Showing the latest 1,000 entries">Narrow the dates to see older visits.</Alert>}

      <Card className="overflow-hidden">
        {!ready || list.isLoading ? (
          <div className="space-y-2 p-4">{Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-10 w-full" />)}</div>
        ) : list.isError ? (
          <ErrorState description={(list.error as Error).message} onRetry={() => list.refetch()} />
        ) : rows.length === 0 ? (
          <EmptyState title="No visitors" description="No visits match these filters." />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[52rem] text-left text-sm tabular">
              <thead className="border-b border-border bg-background text-support font-semibold text-text-secondary">
                <tr>
                  <th className="px-4 py-2.5">Visitor</th><th className="px-4 py-2.5">Coming from</th><th className="px-4 py-2.5">Met</th><th className="px-4 py-2.5">Relation</th>
                  <th className="px-4 py-2.5">Date</th><th className="px-4 py-2.5">In</th><th className="px-4 py-2.5">Out</th>
                  {!readOnly && <th className="px-4 py-2.5 text-right">Actions</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {rows.map((r) => (
                  <tr key={r.id} className="hover:bg-background/60">
                    <td className="px-4 py-2.5"><p className="font-medium text-navy">{r.name}</p><p className="text-support text-text-secondary">{[r.contact, r.email].filter(Boolean).join(' · ')}</p></td>
                    <td className="px-4 py-2.5">{r.coming_from}</td>
                    <td className="px-4 py-2.5">{r.to_meet || '-'}</td>
                    <td className="px-4 py-2.5">{r.relation}</td>
                    <td className="px-4 py-2.5">{fmtDate(r.meet_date)}</td>
                    <td className="px-4 py-2.5">{hhmm(r.in_time)}</td>
                    <td className="px-4 py-2.5">{hhmm(r.out_time)}</td>
                    {!readOnly && (
                      <td className="px-4 py-2.5 text-right">
                        <div className="inline-flex gap-1">
                          <Button size="sm" variant="ghost" aria-label="Edit visitor" onClick={() => openForm(r)}><Pencil className="size-3.5" /></Button>
                          <Button size="sm" variant="ghost" aria-label="Delete visitor" onClick={() => setRemoving(r)}><Trash2 className="size-3.5 text-danger-fg" /></Button>
                        </div>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent title={editing ? 'Edit visitor' : 'Add visitor'} size="md">
          <form onSubmit={submit} className="space-y-3">
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Visitor name" required>{(a) => <Input {...a} required value={form.name} onChange={set('name')} />}</Field>
              <Field label="Mobile" required>{(a) => <Input {...a} required value={form.contact} onChange={set('contact')} />}</Field>
              <Field label="Email">{(a) => <Input {...a} type="email" value={form.email} onChange={set('email')} />}</Field>
              <Field label="Coming from" required>{(a) => <Input {...a} required value={form.coming_from} onChange={set('coming_from')} />}</Field>
              <Field label="Whom they met">{(a) => <Input {...a} value={form.to_meet} onChange={set('to_meet')} />}</Field>
              <Field label="Relation" required>{(a) => <Input {...a} required value={form.relation} onChange={set('relation')} placeholder="Parent, sibling, vendor..." />}</Field>
              <Field label="Visit date" required>{(a) => <Input {...a} type="date" required value={form.meet_date} onChange={set('meet_date')} />}</Field>
              <div className="grid grid-cols-2 gap-3">
                <Field label="In time" required>{(a) => <Input {...a} type="time" required value={form.in_time} onChange={set('in_time')} />}</Field>
                <Field label="Out time">{(a) => <Input {...a} type="time" value={form.out_time} onChange={set('out_time')} />}</Field>
              </div>
            </div>
            <div className="flex justify-end gap-2 border-t border-border pt-3">
              <Button type="button" variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
              <Button type="submit" loading={saving}>Save</Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      <ConfirmDelete
        open={!!removing}
        noun="visitor entry"
        onClose={() => setRemoving(null)}
        onConfirm={async () => {
          if (!removing) return;
          try {
            const res = await deleteVisitor(removing.id);
            toast.success('Deleted', res.message);
            qc.invalidateQueries({ queryKey: ['live', 'hostel-visitors'] });
          } catch (err) {
            toast.error('Not deleted', (err as Error).message);
          }
        }}
      />
    </div>
  );
}
