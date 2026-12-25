'use client';
import * as React from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Field } from '@/components/ui/field';
import { Input, SearchInput } from '@/components/ui/input';
import { EmptyState, ErrorState } from '@/components/ui/states';
import { useLive } from '@/hooks/use-live';
import { LiveError } from '@/lib/api/live';
import { deleteMaster, fetchMasters, saveMaster, type MasterKind, type MasterRow } from '@/services/office';
import { toast } from '@/stores/toast-store';
import { ConfirmDelete } from '@/features/transport/master-screen';
import { FormDialog } from '@/features/exam/common';
import { HEAD, Loading, TABLE, TD, TH } from '@/features/finance/deposit/common';

interface Def { noun: string; plural: string; fields: { key: keyof MasterRow & string; label: string; required?: boolean; max: number }[]; empty: string }
const DEFS: Record<MasterKind, Def> = {
  places: {
    noun: 'place', plural: 'places', empty: 'No places yet. Add the senders and receivers you write to or hear from; the inward and outward registers pick from this list.',
    fields: [{ key: 'title', label: 'Place', required: true, max: 255 }, { key: 'description', label: 'Description', max: 255 }],
  },
  'file-locations': {
    noun: 'file location', plural: 'file locations', empty: 'No file locations yet. Add the files and cupboards where letters are kept.',
    fields: [{ key: 'title', label: 'File name', required: true, max: 255 }, { key: 'file_code', label: 'File code', max: 255 }, { key: 'file_location', label: 'Location', max: 255 }, { key: 'description', label: 'Description', max: 255 }],
  },
  'petty-titles': {
    noun: 'title', plural: 'titles', empty: 'No petty cash titles yet. Add the heads you spend petty cash under, such as Tea or Stationery.',
    fields: [{ key: 'title', label: 'Title', required: true, max: 255 }],
  },
};

/** Place master, Physical file location and Petty cash master: short lists of names the front office picks from. */
export function OfficeMasterScreen({ kind }: { kind: MasterKind }) {
  const def = DEFS[kind];
  const qc = useQueryClient();
  const { ready, institute_id } = useLive();
  const [search, setSearch] = React.useState('');
  const [editing, setEditing] = React.useState<MasterRow | 'new' | null>(null);
  const [removing, setRemoving] = React.useState<MasterRow | null>(null);
  const q = useQuery({ queryKey: ['live', 'office-master', kind, institute_id], queryFn: () => fetchMasters(kind), enabled: ready, staleTime: 0, retry: false });
  const refresh = () => { qc.invalidateQueries({ queryKey: ['live', 'office-master', kind] }); qc.invalidateQueries({ queryKey: ['live', 'office-lookups'] }); };
  if (!ready || q.isLoading) return <Loading />;
  if (q.error || !q.data) return <ErrorState description={(q.error as Error)?.message ?? 'Could not load'} onRetry={() => q.refetch()} />;
  const term = search.trim().toLowerCase();
  const rows = q.data.filter((r) => !term || def.fields.some((f) => String(r[f.key] ?? '').toLowerCase().includes(term)));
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
              <thead className={HEAD}><tr>{def.fields.map((f) => <th key={f.key} className={TH}>{f.label}</th>)}<th className={`${TH} text-right`}>Used</th><th className={`${TH} w-24 text-right`}>Actions</th></tr></thead>
              <tbody className="divide-y divide-border">
                {rows.map((r) => (
                  <tr key={r.id} className="hover:bg-background/60">
                    {def.fields.map((f, i) => <td key={f.key} className={`${TD} ${i === 0 ? 'font-medium' : ''}`}>{String(r[f.key] ?? '') || '-'}</td>)}
                    <td className={`${TD} text-right`}>{r.used}</td>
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
      {editing && <MasterDialog kind={kind} def={def} row={editing === 'new' ? null : editing} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); refresh(); }} />}
      <ConfirmDelete open={!!removing} noun={def.noun} onClose={() => setRemoving(null)} onConfirm={async () => {
        if (!removing) return;
        try { toast.success('Deleted', (await deleteMaster(kind, removing.id)).message); refresh(); } catch (err) { toast.error('Not deleted', (err as Error).message); }
      }} />
    </div>
  );
}

function MasterDialog({ kind, def, row, onClose, onSaved }: { kind: MasterKind; def: Def; row: MasterRow | null; onClose: () => void; onSaved: () => void }) {
  const [v, setV] = React.useState<Record<string, string>>(() => Object.fromEntries(def.fields.map((f) => [f.key, String(row?.[f.key] ?? '')])));
  const [errors, setErrors] = React.useState<Record<string, string>>({});
  const [saving, setSaving] = React.useState(false);
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const bad: Record<string, string> = {};
    for (const f of def.fields) if (f.required && !v[f.key].trim()) bad[f.key] = `${f.label} is required.`;
    setErrors(bad);
    if (Object.keys(bad).length) return;
    setSaving(true);
    try {
      toast.success('Saved', (await saveMaster(kind, row?.id ?? null, Object.fromEntries(Object.entries(v).map(([k, x]) => [k, x.trim()])))).message); onSaved();
    } catch (err) {
      if (err instanceof LiveError && err.fields) setErrors(Object.fromEntries(Object.entries(err.fields).map(([k, x]) => [k, x[0]])));
      toast.error('Not saved', (err as Error).message);
    } finally { setSaving(false); }
  };
  return (
    <FormDialog open size="md" title={row ? `Edit ${def.noun}` : `Add ${def.noun}`} onClose={onClose} onSubmit={submit} saving={saving}>
      <div className="grid gap-3 sm:grid-cols-2">
        {def.fields.map((f, i) => (
          <div key={f.key} className={def.fields.length === 1 || (i === 0 && def.fields.length > 2) ? 'sm:col-span-2' : ''}>
            <Field label={f.label} required={f.required} error={errors[f.key]}>{(a) => <Input {...a} maxLength={f.max} value={v[f.key]} onChange={(e) => setV((s) => ({ ...s, [f.key]: e.target.value }))} />}</Field>
          </div>
        ))}
      </div>
    </FormDialog>
  );
}
