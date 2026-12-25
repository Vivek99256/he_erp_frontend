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
import { fmtMoney } from '@/lib/mock/gen';
import { deleteMaster, fetchMaster, fetchTransportLookups, saveMaster, type MasterKey, type MasterRow, type TransportLookups } from '@/services/transport';
import { toast } from '@/stores/toast-store';

type FieldKind = 'text' | 'number' | 'time' | 'select';
interface FieldDef {
  key: string;
  label: string;
  kind: FieldKind;
  required?: boolean;
  /** Options come from the lookups (driver list, shifts ...) or are fixed. */
  options?: (l: TransportLookups | undefined) => Option[];
  step?: string;
  helper?: string;
}
interface ColumnDef { key: string; label: string; align?: 'right'; render?: (r: MasterRow) => React.ReactNode }
interface MasterDef { noun: string; plural: string; searchKeys: string[]; fields: FieldDef[]; columns: ColumnDef[]; empty: string }

const hhmm = (v: unknown) => (v ? String(v).slice(0, 5) : '');
const text = (v: unknown) => (v === null || v === undefined || v === '' ? '-' : String(v));

const DEFS: Record<MasterKey, MasterDef> = {
  shifts: {
    noun: 'shift', plural: 'shifts', searchKeys: ['shift_title'], empty: 'No shifts yet. Add the morning and afternoon shifts first; vehicles are linked to a shift.',
    fields: [
      { key: 'shift_title', label: 'Shift title', kind: 'text', required: true },
      { key: 'shift_rate', label: 'Shift rate (₹)', kind: 'number', step: '1' },
      { key: 'km_amount', label: 'Amount per km (₹)', kind: 'number', step: '1' },
    ],
    columns: [
      { key: 'shift_title', label: 'Shift' },
      { key: 'shift_rate', label: 'Shift rate', align: 'right', render: (r) => (r.shift_rate == null ? '-' : fmtMoney(Number(r.shift_rate))) },
      { key: 'km_amount', label: 'Amount per km', align: 'right', render: (r) => (r.km_amount == null ? '-' : fmtMoney(Number(r.km_amount))) },
    ],
  },
  staff: {
    noun: 'driver or conductor', plural: 'drivers and conductors', searchKeys: ['first_name', 'last_name', 'mobile'], empty: 'No drivers or conductors yet.',
    fields: [
      { key: 'first_name', label: 'First name', kind: 'text', required: true },
      { key: 'last_name', label: 'Last name', kind: 'text' },
      { key: 'mobile', label: 'Mobile', kind: 'text', required: true },
      { key: 'type', label: 'Role', kind: 'select', required: true, options: () => [{ value: 'Driver', label: 'Driver' }, { value: 'Conductor', label: 'Conductor' }] },
    ],
    columns: [
      { key: 'first_name', label: 'Name', render: (r) => `${r.first_name ?? ''} ${r.last_name ?? ''}`.trim() },
      { key: 'type', label: 'Role' },
      { key: 'mobile', label: 'Mobile' },
    ],
  },
  vehicles: {
    noun: 'vehicle', plural: 'vehicles', searchKeys: ['title', 'vehicle_number', 'driver_name'], empty: 'No vehicles yet. Add a shift and a driver first, then the vehicle.',
    fields: [
      { key: 'title', label: 'Vehicle name', kind: 'text', required: true },
      { key: 'vehicle_number', label: 'Registration number', kind: 'text', required: true },
      { key: 'vehicle_type', label: 'Vehicle type', kind: 'select', required: true, options: (l) => (l?.vehicle_types ?? []).map((t) => ({ value: t, label: t })) },
      { key: 'sitting_capacity', label: 'Seating capacity', kind: 'number', required: true, step: '1' },
      { key: 'school_shift', label: 'Shift', kind: 'select', required: true, options: (l) => (l?.shifts ?? []).map((s) => ({ value: String(s.id), label: s.shift_title })) },
      { key: 'driver', label: 'Driver', kind: 'select', required: true, options: (l) => (l?.drivers ?? []).map((d) => ({ value: String(d.id), label: d.name })) },
      { key: 'conductor', label: 'Conductor', kind: 'select', options: (l) => [{ value: '0', label: 'None' }, ...(l?.conductors ?? []).map((d) => ({ value: String(d.id), label: d.name }))] },
      { key: 'vehicle_identity_number', label: 'Chassis / identity number', kind: 'text' },
    ],
    columns: [
      { key: 'title', label: 'Vehicle' },
      { key: 'vehicle_number', label: 'Registration' },
      { key: 'vehicle_type', label: 'Type' },
      { key: 'sitting_capacity', label: 'Seats', align: 'right' },
      { key: 'shift_title', label: 'Shift', render: (r) => text(r.shift_title) },
      { key: 'driver_name', label: 'Driver', render: (r) => text(r.driver_name) },
      { key: 'conductor_name', label: 'Conductor', render: (r) => text(r.conductor_name) },
    ],
  },
  routes: {
    noun: 'route', plural: 'routes', searchKeys: ['route_name'], empty: 'No routes for this academic year yet.',
    fields: [
      { key: 'route_name', label: 'Route name', kind: 'text', required: true },
      { key: 'from_time', label: 'Starts at', kind: 'time', required: true },
      { key: 'to_time', label: 'Ends at', kind: 'time', required: true },
    ],
    columns: [
      { key: 'route_name', label: 'Route' },
      { key: 'from_time', label: 'Starts', render: (r) => hhmm(r.from_time) || '-' },
      { key: 'to_time', label: 'Ends', render: (r) => hhmm(r.to_time) || '-' },
    ],
  },
  stops: {
    noun: 'stop', plural: 'stops', searchKeys: ['stop_name'], empty: 'No stops for this academic year yet.',
    fields: [{ key: 'stop_name', label: 'Stop name', kind: 'text', required: true }],
    columns: [{ key: 'stop_name', label: 'Stop' }],
  },
  rates: {
    noun: 'distance rate', plural: 'distance rates', searchKeys: ['distance_from_school'], empty: 'No distance rates for this academic year yet.',
    fields: [
      { key: 'distance_from_school', label: 'Slab name', kind: 'text', required: true, helper: 'For example 1 K.M To 1.9 K.M' },
      { key: 'from_distance', label: 'From (km)', kind: 'number', required: true, step: '0.1' },
      { key: 'to_distance', label: 'To (km)', kind: 'number', required: true, step: '0.1' },
      { key: 'rick_old', label: 'Rickshaw, existing students (₹)', kind: 'number', required: true, step: '1' },
      { key: 'rick_new', label: 'Rickshaw, new students (₹)', kind: 'number', required: true, step: '1' },
      { key: 'van_old', label: 'Van, existing students (₹)', kind: 'number', required: true, step: '1' },
      { key: 'van_new', label: 'Van, new students (₹)', kind: 'number', required: true, step: '1' },
    ],
    columns: [
      { key: 'distance_from_school', label: 'Slab' },
      { key: 'from_distance', label: 'From km', align: 'right' },
      { key: 'to_distance', label: 'To km', align: 'right' },
      { key: 'rick_old', label: 'Rickshaw existing', align: 'right', render: (r) => fmtMoney(Number(r.rick_old ?? 0)) },
      { key: 'rick_new', label: 'Rickshaw new', align: 'right', render: (r) => fmtMoney(Number(r.rick_new ?? 0)) },
      { key: 'van_old', label: 'Van existing', align: 'right', render: (r) => fmtMoney(Number(r.van_old ?? 0)) },
      { key: 'van_new', label: 'Van new', align: 'right', render: (r) => fmtMoney(Number(r.van_new ?? 0)) },
    ],
  },
};

const initial = (def: MasterDef, row: MasterRow | null): Record<string, string> =>
  Object.fromEntries(def.fields.map((f) => {
    const v = row?.[f.key];
    if (f.kind === 'time') return [f.key, hhmm(v)];
    if (f.key === 'conductor') return [f.key, v ? String(v) : '0'];
    return [f.key, v === null || v === undefined ? '' : String(v)];
  }));

/** One screen for every simple transport master. The server validates everything; this only collects input. */
export function TransportMasterScreen({ master }: { master: MasterKey }) {
  const def = DEFS[master];
  const qc = useQueryClient();
  const { ready } = useLive();
  const [search, setSearch] = React.useState('');
  const list = useQuery({ queryKey: ['live', 'transport-master', master], queryFn: () => fetchMaster(master), enabled: ready });
  const needsLookups = def.fields.some((f) => f.options);
  const lookups = useQuery({ queryKey: ['live', 'transport-lookups'], queryFn: fetchTransportLookups, enabled: ready && needsLookups });

  const [open, setOpen] = React.useState(false);
  const [editing, setEditing] = React.useState<MasterRow | null>(null);
  const [form, setForm] = React.useState<Record<string, string>>({});
  const [saving, setSaving] = React.useState(false);
  const [removing, setRemoving] = React.useState<MasterRow | null>(null);

  const rows = React.useMemo(() => {
    const all = list.data ?? [];
    const needle = search.trim().toLowerCase();
    if (!needle) return all;
    return all.filter((r) => def.searchKeys.some((k) => String(r[k] ?? '').toLowerCase().includes(needle)));
  }, [list.data, search, def.searchKeys]);

  const refresh = () => {
    qc.invalidateQueries({ queryKey: ['live', 'transport-master'] });
    qc.invalidateQueries({ queryKey: ['live', 'transport-lookups'] });
  };

  const openForm = (row: MasterRow | null) => {
    setEditing(row);
    setForm(initial(def, row));
    setOpen(true);
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const body: Record<string, unknown> = {};
    for (const f of def.fields) {
      const v = (form[f.key] ?? '').trim();
      if (f.kind === 'number') body[f.key] = v === '' ? null : Number(v);
      else if (f.kind === 'select' && f.key !== 'type' && f.key !== 'vehicle_type') body[f.key] = v === '' || v === '0' ? null : Number(v);
      else body[f.key] = v;
    }
    setSaving(true);
    try {
      const res = await saveMaster(master, editing?.id ?? null, body);
      toast.success(editing ? 'Updated' : 'Added', res.message);
      setOpen(false);
      refresh();
    } catch (err) {
      toast.error('Not saved', (err as Error).message);
    } finally {
      setSaving(false);
    }
  };

  const confirmRemove = async () => {
    if (!removing) return;
    try {
      const res = await deleteMaster(master, removing.id);
      toast.success('Deleted', res.message);
      refresh();
    } catch (err) {
      toast.error('Not deleted', (err as Error).message);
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
                      <td key={c.key} className={`px-4 py-2.5 ${c.align === 'right' ? 'text-right' : ''} ${i === 0 ? 'font-medium text-navy' : ''}`}>{c.render ? c.render(r) : text(r[c.key])}</td>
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
                    <Input {...a} type={f.kind === 'text' ? 'text' : f.kind} step={f.step} min={f.kind === 'number' ? 0 : undefined} required={f.required} value={form[f.key] ?? ''} onChange={(e) => setForm((s) => ({ ...s, [f.key]: e.target.value }))} />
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

      <ConfirmDelete open={!!removing} noun={def.noun} onClose={() => setRemoving(null)} onConfirm={confirmRemove} />
    </div>
  );
}

/** Small confirmation before a delete; the server still refuses when the record is in use. */
export function ConfirmDelete({ open, noun, onClose, onConfirm }: { open: boolean; noun: string; onClose: () => void; onConfirm: () => Promise<void> | void }) {
  const [busy, setBusy] = React.useState(false);
  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent title={`Delete ${noun}?`} size="sm">
        <p className="text-sm text-text-secondary">This cannot be undone. If the {noun} is used elsewhere, you will be told what to remove first.</p>
        <div className="mt-4 flex justify-end gap-2 border-t border-border pt-3">
          <Button type="button" variant="outline" onClick={onClose}>Cancel</Button>
          <Button type="button" variant="destructive" loading={busy} onClick={async () => { setBusy(true); try { await onConfirm(); } finally { setBusy(false); onClose(); } }}>Delete</Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
