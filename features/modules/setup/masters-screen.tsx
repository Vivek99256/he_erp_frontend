'use client';
import * as React from 'react';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Field } from '@/components/ui/field';
import { Input, SearchInput } from '@/components/ui/input';
import { Select, type Option } from '@/components/ui/select';
import { EmptyState, ErrorState } from '@/components/ui/states';
import { deleteMasterRow, fetchMasterRows, saveMasterRow, type MasterKind, type MasterRow } from '@/services/setup-screens';
import { toast } from '@/stores/toast-store';
import { ConfirmDelete } from '@/features/transport/master-screen';
import { FormDialog } from '@/features/exam/common';
import { HEAD, Loading, TABLE, TD, TH } from '@/features/finance/deposit/common';
import { useRefresh, useSave, useSetupQuery } from './common';

interface Col { key: string; label: string; max?: number; required?: boolean; options?: Option[]; initial?: string; helper?: string; wide?: boolean; status?: boolean }
interface Def { noun: string; plural: string; empty: string; used: boolean; cols: Col[] }

const YES_NO: Option[] = [{ value: 'Yes', label: 'Yes' }, { value: 'No', label: 'No' }];
const DEFS: Record<MasterKind, Def> = {
  'room-types': {
    noun: 'room type', plural: 'room types', used: false, empty: 'No room types yet. Add the kinds of hostel room you offer, such as AC room.',
    cols: [{ key: 'name', label: 'Room type', max: 255, required: true }, { key: 'status', label: 'Active', options: YES_NO, initial: 'Yes', required: true, status: true }],
  },
  'admission-categories': {
    noun: 'category', plural: 'admission categories', used: true, empty: 'No admission categories yet. Add the categories hostel students are admitted under.',
    cols: [{ key: 'title', label: 'Category', max: 255, required: true }, { key: 'description', label: 'Description', max: 255, required: true }],
  },
  'request-types': {
    noun: 'request type', plural: 'request types', used: true, empty: 'No request types for this academic year yet. Add the requests a student can raise, such as a placement status.',
    cols: [
      { key: 'title', label: 'Request title', max: 50, required: true, wide: true },
      { key: 'proof_required', label: 'Proof document required', options: [{ value: 'Y', label: 'Yes' }, { value: 'N', label: 'No' }], initial: 'N', required: true },
      { key: 'proof_name', label: 'Proof document name', max: 50 },
      { key: 'amount', label: 'Amount', max: 50, helper: 'Leave blank when there is no charge.' },
    ],
  },
  biometric: {
    noun: 'device', plural: 'biometric devices', used: false, empty: 'No biometric device is registered for this institute yet.',
    cols: [{ key: 'device_id', label: 'Device ID', max: 100, required: true, helper: 'The identifier of the attendance machine, as its supplier gives it.', wide: true }],
  },
};

const shown = (c: Col, r: MasterRow) => {
  const v = String(r[c.key] ?? '');
  return c.options ? c.options.find((o) => o.value === v)?.label ?? (v || '-') : v || '-';
};

/** Room type, admission category, student request type and biometric device: short lists with add, edit and delete. */
export function SetupMasterScreen({ kind }: { kind: MasterKind }) {
  const def = DEFS[kind];
  const refresh = useRefresh();
  const [search, setSearch] = React.useState('');
  const [editing, setEditing] = React.useState<MasterRow | 'new' | null>(null);
  const [removing, setRemoving] = React.useState<MasterRow | null>(null);
  const q = useSetupQuery([kind], () => fetchMasterRows(kind));
  if (!q.ready || q.isLoading) return <Loading />;
  if (q.error || !q.data) return <ErrorState description={(q.error as Error)?.message ?? 'Could not load'} onRetry={() => q.refetch()} />;
  const term = search.trim().toLowerCase();
  const rows = q.data.filter((r) => !term || def.cols.some((c) => shown(c, r).toLowerCase().includes(term)));
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="w-72 max-w-full"><SearchInput aria-label={`Search ${def.plural}`} placeholder={`Search ${def.plural}`} value={search} onChange={(e) => setSearch(e.target.value)} onClear={() => setSearch('')} /></div>
        <Button onClick={() => setEditing('new')}><Plus className="size-3.5" />Add {def.noun}</Button>
      </div>
      {rows.length === 0 ? <Card><EmptyState title={term ? 'Nothing matches' : `No ${def.plural} yet`} description={term ? 'Try a different search.' : def.empty} /></Card> : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className={`${TABLE} min-w-[36rem]`}>
              <thead className={HEAD}><tr>{def.cols.map((c) => <th key={c.key} className={TH}>{c.label}</th>)}{def.used && <th className={`${TH} text-right`}>Used</th>}<th className={`${TH} w-24 text-right`}>Actions</th></tr></thead>
              <tbody className="divide-y divide-border">
                {rows.map((r) => (
                  <tr key={r.id} className="hover:bg-background/60">
                    {def.cols.map((c, i) => <td key={c.key} className={`${TD} ${i === 0 ? 'font-medium' : ''}`}>{c.status ? <Badge variant={r[c.key] === 'Yes' ? 'success' : 'neutral'}>{shown(c, r)}</Badge> : shown(c, r)}</td>)}
                    {def.used && <td className={`${TD} text-right`}>{r.used}</td>}
                    <td className={`${TD} text-right`}><span className="inline-flex gap-1">
                      <Button size="sm" variant="ghost" aria-label={`Edit ${def.noun}`} onClick={() => setEditing(r)}><Pencil className="size-3.5" /></Button>
                      <Button size="sm" variant="ghost" aria-label={`Delete ${def.noun}`} disabled={r.used > 0} title={r.used > 0 ? 'Used in saved records' : undefined} onClick={() => setRemoving(r)}><Trash2 className="size-3.5" /></Button>
                    </span></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}
      {editing && <MasterDialog kind={kind} def={def} row={editing === 'new' ? null : editing} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); refresh(kind); }} />}
      <ConfirmDelete open={!!removing} noun={def.noun} onClose={() => setRemoving(null)} onConfirm={async () => {
        if (!removing) return;
        try { toast.success('Deleted', (await deleteMasterRow(kind, removing.id)).message); refresh(kind); } catch (err) { toast.error('Not deleted', (err as Error).message); }
      }} />
    </div>
  );
}

function MasterDialog({ kind, def, row, onClose, onSaved }: { kind: MasterKind; def: Def; row: MasterRow | null; onClose: () => void; onSaved: () => void }) {
  const [v, setV] = React.useState<Record<string, string>>(() => Object.fromEntries(def.cols.map((c) => [c.key, String(row?.[c.key] ?? c.initial ?? '')])));
  const { saving, errors, setErrors, submit } = useSave();
  const send = async (e: React.FormEvent) => {
    e.preventDefault();
    const bad = Object.fromEntries(def.cols.filter((c) => c.required && !v[c.key].trim()).map((c) => [c.key, `${c.label} is required.`]));
    setErrors(bad);
    if (Object.keys(bad).length) return;
    if (await submit(() => saveMasterRow(kind, row?.id ?? null, v))) onSaved();
  };
  return (
    <FormDialog open size="md" title={row ? `Edit ${def.noun}` : `Add ${def.noun}`} onClose={onClose} onSubmit={send} saving={saving}>
      <div className="grid gap-3 sm:grid-cols-2">
        {def.cols.map((c) => (
          <div key={c.key} className={c.wide ? 'sm:col-span-2' : ''}>
            <Field label={c.label} required={c.required} error={errors[c.key]} helper={c.helper}>{(a) => (c.options
              ? <Select {...a} value={v[c.key] ?? ''} onValueChange={(x) => setV((s) => ({ ...s, [c.key]: x }))} options={c.options} />
              : <Input {...a} maxLength={c.max} value={v[c.key]} onChange={(e) => setV((s) => ({ ...s, [c.key]: e.target.value }))} />)}</Field>
          </div>
        ))}
      </div>
    </FormDialog>
  );
}
