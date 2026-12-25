'use client';
import * as React from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Pencil, Plus, Search, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Select, type Option } from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { EmptyState, ErrorState } from '@/components/ui/states';
import { useLive } from '@/hooks/use-live';
import { ConfirmDelete } from '@/features/transport/master-screen';
import { deleteHostelMaster, fetchHostelLookups, fetchHostelMaster, saveHostelMaster, type HostelLookups, type HostelMasterKey, type HostelMasterRow } from '@/services/hostel';
import { toast } from '@/stores/toast-store';

interface FieldDef { key: string; label: string; kind: 'text' | 'select'; required?: boolean; options?: (l: HostelLookups | undefined) => Option[]; numeric?: boolean; helper?: string }
interface ColumnDef { key: string; label: string; align?: 'right' }
interface MasterDef { noun: string; plural: string; searchKeys: string[]; fields: FieldDef[]; columns: ColumnDef[]; empty: string }

const dash = (v: unknown) => (v === null || v === undefined || v === '' ? '-' : String(v));

const DEFS: Record<HostelMasterKey, MasterDef> = {
  types: {
    noun: 'hostel type', plural: 'hostel types', searchKeys: ['hostel_type', 'description'], empty: 'No hostel types yet. Add types such as Boys and Girls first.',
    fields: [
      { key: 'hostel_type', label: 'Hostel type', kind: 'text', required: true, helper: 'A type named Boys or Girls only takes that gender.' },
      { key: 'status', label: 'Active', kind: 'select', options: () => [{ value: 'Yes', label: 'Yes' }, { value: 'No', label: 'No' }] },
      { key: 'description', label: 'Description', kind: 'text' },
    ],
    columns: [{ key: 'hostel_type', label: 'Type' }, { key: 'status', label: 'Active' }, { key: 'description', label: 'Description' }],
  },
  hostels: {
    noun: 'hostel', plural: 'hostels', searchKeys: ['name', 'code', 'warden', 'type_name'], empty: 'No hostels yet.',
    fields: [
      { key: 'hostel_type_id', label: 'Hostel type', kind: 'select', required: true, numeric: true, options: (l) => (l?.types ?? []).map((t) => ({ value: String(t.id), label: t.hostel_type })) },
      { key: 'code', label: 'Hostel code', kind: 'text', required: true },
      { key: 'name', label: 'Hostel name', kind: 'text', required: true },
      { key: 'description', label: 'Description', kind: 'text' },
      { key: 'warden', label: 'Warden', kind: 'text' },
      { key: 'warden_contact', label: 'Warden mobile', kind: 'text' },
    ],
    columns: [{ key: 'name', label: 'Hostel' }, { key: 'code', label: 'Code' }, { key: 'type_name', label: 'Type' }, { key: 'warden', label: 'Warden' }, { key: 'warden_contact', label: 'Warden mobile' }],
  },
  buildings: {
    noun: 'building', plural: 'buildings', searchKeys: ['building_name', 'hostel_name'], empty: 'No buildings yet. Add a hostel first.',
    fields: [
      { key: 'hostel_id', label: 'Hostel', kind: 'select', required: true, numeric: true, options: (l) => (l?.hostels ?? []).map((h) => ({ value: String(h.id), label: h.name })) },
      { key: 'building_name', label: 'Building name', kind: 'text', required: true },
    ],
    columns: [{ key: 'building_name', label: 'Building' }, { key: 'hostel_name', label: 'Hostel' }],
  },
  floors: {
    noun: 'floor', plural: 'floors', searchKeys: ['floor_name', 'building_name', 'hostel_name'], empty: 'No floors yet. Add a building first.',
    fields: [
      { key: 'building_id', label: 'Building', kind: 'select', required: true, numeric: true, options: (l) => (l?.buildings ?? []).map((b) => ({ value: String(b.id), label: `${b.hostel_name ?? ''} · ${b.building_name}` })) },
      { key: 'floor_name', label: 'Floor name', kind: 'text', required: true },
    ],
    columns: [{ key: 'floor_name', label: 'Floor' }, { key: 'building_name', label: 'Building' }, { key: 'hostel_name', label: 'Hostel' }],
  },
  rooms: {
    noun: 'room', plural: 'rooms', searchKeys: ['room_name', 'floor_name', 'building_name', 'hostel_name'], empty: 'No rooms yet. Add a floor first.',
    fields: [
      { key: 'floor_id', label: 'Floor', kind: 'select', required: true, numeric: true, options: (l) => (l?.floors ?? []).map((f) => ({ value: String(f.id), label: `${f.building_name ?? ''} · ${f.floor_name}` })) },
      { key: 'room_name', label: 'Room name or number', kind: 'text', required: true },
    ],
    columns: [{ key: 'room_name', label: 'Room' }, { key: 'floor_name', label: 'Floor' }, { key: 'building_name', label: 'Building' }, { key: 'hostel_name', label: 'Hostel' }, { key: 'occupants', label: 'Residents this year', align: 'right' }],
  },
};

const initial = (def: MasterDef, row: HostelMasterRow | null): Record<string, string> =>
  Object.fromEntries(def.fields.map((f) => [f.key, row?.[f.key] === null || row?.[f.key] === undefined ? (f.key === 'status' ? 'Yes' : '') : String(row[f.key])]));

/** One screen for every hostel master. The server validates everything and refuses deletes of records in use. */
export function HostelMasterScreen({ master }: { master: HostelMasterKey }) {
  const def = DEFS[master];
  const qc = useQueryClient();
  const { ready } = useLive();
  const [search, setSearch] = React.useState('');
  const list = useQuery({ queryKey: ['live', 'hostel-master', master], queryFn: () => fetchHostelMaster(master), enabled: ready });
  const needsLookups = def.fields.some((f) => f.options);
  const lookups = useQuery({ queryKey: ['live', 'hostel-lookups'], queryFn: fetchHostelLookups, enabled: ready && needsLookups });

  const [open, setOpen] = React.useState(false);
  const [editing, setEditing] = React.useState<HostelMasterRow | null>(null);
  const [form, setForm] = React.useState<Record<string, string>>({});
  const [saving, setSaving] = React.useState(false);
  const [removing, setRemoving] = React.useState<HostelMasterRow | null>(null);

  const rows = React.useMemo(() => {
    const all = list.data ?? [];
    const needle = search.trim().toLowerCase();
    return needle ? all.filter((r) => def.searchKeys.some((k) => String(r[k] ?? '').toLowerCase().includes(needle))) : all;
  }, [list.data, search, def.searchKeys]);

  const refresh = () => {
    qc.invalidateQueries({ queryKey: ['live', 'hostel-master'] });
    qc.invalidateQueries({ queryKey: ['live', 'hostel-lookups'] });
  };

  const openForm = (row: HostelMasterRow | null) => {
    setEditing(row);
    setForm(initial(def, row));
    setOpen(true);
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const body: Record<string, unknown> = {};
    for (const f of def.fields) {
      const v = (form[f.key] ?? '').trim();
      body[f.key] = f.numeric ? (v === '' ? null : Number(v)) : v;
    }
    setSaving(true);
    try {
      const res = await saveHostelMaster(master, editing?.id ?? null, body);
      toast.success(editing ? 'Updated' : 'Added', res.message);
      setOpen(false);
      refresh();
    } catch (err) {
      toast.error('Not saved', (err as Error).message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-4">
      <Card className="flex flex-wrap items-center justify-between gap-3 p-3.5">
        <div className="w-72">
          <Input leading={<Search aria-hidden />} aria-label={`Search ${def.plural}`} value={search} onChange={(e) => setSearch(e.target.value)} placeholder={`Search ${def.plural}`} />
        </div>
        <Button size="sm" onClick={() => openForm(null)}><Plus className="size-3.5" />Add {def.noun}</Button>
      </Card>

      <Card className="overflow-hidden">
        {!ready || list.isLoading ? (
          <div className="space-y-2 p-4">{Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-10 w-full" />)}</div>
        ) : list.isError ? (
          <ErrorState onRetry={() => list.refetch()} />
        ) : rows.length === 0 ? (
          <EmptyState title={search ? 'No matches' : `No ${def.plural}`} description={search ? 'Try a different search.' : def.empty} />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[32rem] text-left text-sm tabular">
              <thead className="border-b border-border bg-background text-support font-semibold text-text-secondary">
                <tr>
                  {def.columns.map((c) => <th key={c.key} className={`px-4 py-2.5 ${c.align === 'right' ? 'text-right' : ''}`}>{c.label}</th>)}
                  <th className="px-4 py-2.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {rows.map((r) => (
                  <tr key={r.id} className="hover:bg-background/60">
                    {def.columns.map((c, i) => (
                      <td key={c.key} className={`px-4 py-2.5 ${c.align === 'right' ? 'text-right' : ''} ${i === 0 ? 'font-medium text-navy' : ''}`}>{dash(r[c.key])}</td>
                    ))}
                    <td className="px-4 py-2.5 text-right">
                      <div className="inline-flex gap-1">
                        <Button size="sm" variant="ghost" aria-label={`Edit ${def.noun}`} onClick={() => openForm(r)}><Pencil className="size-3.5" /></Button>
                        <Button size="sm" variant="ghost" aria-label={`Delete ${def.noun}`} onClick={() => setRemoving(r)}><Trash2 className="size-3.5 text-danger-fg" /></Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent title={`${editing ? 'Edit' : 'Add'} ${def.noun}`} size="md">
          <form onSubmit={submit} className="space-y-3">
            <div className="grid gap-3 sm:grid-cols-2">
              {def.fields.map((f) => (
                <Field key={f.key} label={f.label} required={f.required} helper={f.helper}>
                  {(a) => f.kind === 'select' ? (
                    <Select {...a} value={form[f.key] || undefined} onValueChange={(v) => setForm((s) => ({ ...s, [f.key]: v }))} options={f.options?.(lookups.data) ?? []} placeholder="Choose..." />
                  ) : (
                    <Input {...a} required={f.required} value={form[f.key] ?? ''} onChange={(e) => setForm((s) => ({ ...s, [f.key]: e.target.value }))} />
                  )}
                </Field>
              ))}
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
        noun={def.noun}
        onClose={() => setRemoving(null)}
        onConfirm={async () => {
          if (!removing) return;
          try {
            const res = await deleteHostelMaster(master, removing.id);
            toast.success('Deleted', res.message);
            refresh();
          } catch (err) {
            toast.error('Not deleted', (err as Error).message);
          }
        }}
      />
    </div>
  );
}
