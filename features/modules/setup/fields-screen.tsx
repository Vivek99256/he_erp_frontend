'use client';
import * as React from 'react';
import { Plus, Trash2, X } from 'lucide-react';
import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Checkbox, OptionLabel } from '@/components/ui/checkbox';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { Field } from '@/components/ui/field';
import { Input, SearchInput } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { EmptyState, ErrorState } from '@/components/ui/states';
import { LiveError } from '@/lib/api/live';
import { addField, fetchFields, removeField, type CustomField, type FieldList } from '@/services/setup-screens';
import { toast } from '@/stores/toast-store';
import { FormDialog } from '@/features/exam/common';
import { HEAD, Loading, TABLE, TD, TH } from '@/features/finance/deposit/common';
import { fieldErrors, useRefresh, useSetupQuery, type Errors } from './common';

/** Field settings: the extra fields an institute adds to its forms. */
export function FieldSettingsScreen() {
  const refresh = useRefresh();
  const [search, setSearch] = React.useState('');
  const [module, setModule] = React.useState('all');
  const [adding, setAdding] = React.useState(false);
  const [removing, setRemoving] = React.useState<CustomField | null>(null);
  const [busy, setBusy] = React.useState(false);
  const q = useSetupQuery(['fields'], fetchFields);
  if (!q.ready || q.isLoading) return <Loading />;
  if (q.error || !q.data) return <ErrorState description={(q.error as Error)?.message ?? 'Could not load'} onRetry={() => q.refetch()} />;
  const data = q.data;
  const typeName = (t: string) => data.types.find((x) => x.value === t)?.label ?? t;
  const inUse = [...new Map(data.data.map((f) => [f.table_name, f.module])).entries()];
  const term = search.trim().toLowerCase();
  const rows = data.data.filter((f) => (module === 'all' || f.table_name === module) && (!term || [f.field_label, f.field_name, f.module].some((x) => String(x ?? '').toLowerCase().includes(term))));
  const remove = async () => {
    if (!removing) return;
    setBusy(true);
    try { toast.success('Removed', (await removeField(removing.id)).message); refresh('fields'); } catch (err) { toast.error('Not removed', (err as Error).message); }
    setBusy(false); setRemoving(null);
  };
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="flex flex-wrap items-end gap-3">
          <div className="w-64 max-w-full"><SearchInput aria-label="Search fields" placeholder="Search fields" value={search} onChange={(e) => setSearch(e.target.value)} onClear={() => setSearch('')} /></div>
          <div className="w-56 max-w-full"><Select aria-label="Module" value={module} onValueChange={setModule} options={[{ value: 'all', label: 'All modules' }, ...inUse.map(([value, label]) => ({ value, label }))]} /></div>
        </div>
        <Button onClick={() => setAdding(true)}><Plus className="size-3.5" />Add field</Button>
      </div>
      {rows.length === 0 ? <Card><EmptyState title={data.data.length ? 'Nothing matches' : 'No custom fields yet'} description={data.data.length ? 'Try a different search or module.' : 'Add a field to put it on the forms of a module.'} /></Card> : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className={`${TABLE} min-w-[56rem]`}>
              <thead className={HEAD}><tr><th className={TH}>Module</th><th className={TH}>Field label</th><th className={TH}>Field name</th><th className={TH}>Type</th><th className={TH}>Choices / tooltip</th><th className={TH}>Order</th><th className={`${TH} w-20 text-right`}>Actions</th></tr></thead>
              <tbody className="divide-y divide-border">
                {rows.map((f) => (
                  <tr key={f.id} className="hover:bg-background/60">
                    <td className={TD}>{f.module}</td>
                    <td className={`${TD} font-medium`}>
                      {f.field_label || '-'}
                      <span className="ml-2 inline-flex gap-1">{f.required && <Badge variant="warning">Mandatory</Badge>}{f.common_to_all && <Badge variant="info">All institutes</Badge>}</span>
                    </td>
                    <td className={`${TD} text-text-secondary`}>{f.field_name}</td>
                    <td className={TD}>{typeName(f.field_type)}</td>
                    <td className={`${TD} max-w-64 text-text-secondary`}>{f.options.length ? f.options.map((o) => o.label).join(', ') : f.field_message || '-'}</td>
                    <td className={TD}>{f.sort_order}</td>
                    <td className={`${TD} text-right`}>
                      <Button size="sm" variant="ghost" aria-label="Remove field" disabled={!f.own || (f.common_to_all && !data.can_common)} title={!f.own ? 'Shared by another institute' : f.common_to_all && !data.can_common ? 'Shared with all institutes: Super Admin only' : undefined} onClick={() => setRemoving(f)}><Trash2 className="size-3.5" /></Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}
      {adding && <AddField list={data} onClose={() => setAdding(false)} onSaved={() => { setAdding(false); refresh('fields'); }} />}
      <Dialog open={!!removing} onOpenChange={(o) => !o && setRemoving(null)}>
        <DialogContent title="Remove field?" size="sm">
          <p className="text-sm text-text-secondary">“{removing?.field_label || removing?.field_name}” will no longer show on the {removing?.module} forms. Values already saved are kept.</p>
          <div className="mt-4 flex justify-end gap-2 border-t border-border pt-3">
            <Button variant="outline" onClick={() => setRemoving(null)}>Cancel</Button>
            <Button variant="destructive" loading={busy} onClick={remove}>Remove</Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function AddField({ list, onClose, onSaved }: { list: FieldList; onClose: () => void; onSaved: () => void }) {
  const [v, setV] = React.useState({ table_name: '', field_name: '', field_label: '', field_type: 'textbox', field_message: '', sort_order: '1', file_size_max: '', required: false, common_to_all: false });
  const [options, setOptions] = React.useState([{ label: '', value: '' }]);
  const [errors, setErrors] = React.useState<Errors>({});
  const [confirm, setConfirm] = React.useState<string | null>(null);
  const [saving, setSaving] = React.useState(false);
  const set = (k: keyof typeof v, x: string | boolean) => { setV((s) => ({ ...s, [k]: x })); setConfirm(null); };
  const hasOptions = v.field_type === 'dropdown' || v.field_type === 'checkbox';

  const send = async (e: React.FormEvent) => {
    e.preventDefault();
    const bad: Errors = {};
    if (!v.table_name) bad.table_name = 'Choose a module.';
    if (!v.field_label.trim()) bad.field_label = 'Field label is required.';
    if (!v.field_name.trim()) bad.field_name = 'Field name is required.';
    setErrors(bad);
    if (Object.keys(bad).length) return;
    setSaving(true);
    try {
      toast.success('Saved', (await addField({ ...v, options: hasOptions ? options : [], confirm: confirm !== null })).message);
      onSaved();
    } catch (err) {
      // a new column is about to be added to the module's records: ask once more
      if (err instanceof LiveError && err.status === 409 && err.message.startsWith('A new column')) setConfirm(err.message);
      else { setErrors(fieldErrors(err)); toast.error('Not saved', (err as Error).message); }
    } finally { setSaving(false); }
  };

  return (
    <FormDialog open size="lg" title="Add field" onClose={onClose} onSubmit={send} saving={saving}>
      <div className="max-h-[65vh] space-y-3 overflow-y-auto p-1">
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Module" required error={errors.table_name}>{(a) => <Select {...a} value={v.table_name} onValueChange={(x) => set('table_name', x)} options={list.modules} placeholder="Choose a module" />}</Field>
          <Field label="Field type" required error={errors.field_type}>{(a) => <Select {...a} value={v.field_type} onValueChange={(x) => set('field_type', x)} options={list.types} />}</Field>
          <Field label="Field label" required error={errors.field_label} helper="What people see on the form.">{(a) => <Input {...a} maxLength={50} value={v.field_label} onChange={(e) => set('field_label', e.target.value)} />}</Field>
          <Field label="Field name" required error={errors.field_name} helper="Letters, numbers and underscores. It cannot be changed later.">{(a) => <Input {...a} maxLength={50} value={v.field_name} onChange={(e) => set('field_name', e.target.value)} />}</Field>
          <Field label="Tooltip" error={errors.field_message}>{(a) => <Input {...a} maxLength={50} value={v.field_message} onChange={(e) => set('field_message', e.target.value)} />}</Field>
          <Field label="Sort order" required error={errors.sort_order}>{(a) => <Input {...a} type="number" min={0} max={9999} value={v.sort_order} onChange={(e) => set('sort_order', e.target.value)} />}</Field>
          {v.field_type === 'file' && <Field label="Largest file (MB)" error={errors.file_size_max}>{(a) => <Input {...a} type="number" min={1} max={100} value={v.file_size_max} onChange={(e) => set('file_size_max', e.target.value)} />}</Field>}
        </div>
        {hasOptions && (
          <fieldset className="space-y-2 rounded-card border border-border p-3">
            <legend className="px-1 text-sm font-medium">Choices</legend>
            {options.map((o, i) => (
              <div key={i} className="flex items-center gap-2">
                <Input aria-label={`Choice ${i + 1} name`} placeholder="Name shown" maxLength={50} value={o.label} onChange={(e) => setOptions((s) => s.map((x, j) => (j === i ? { ...x, label: e.target.value } : x)))} />
                <Input aria-label={`Choice ${i + 1} value`} placeholder="Value saved" maxLength={50} value={o.value} onChange={(e) => setOptions((s) => s.map((x, j) => (j === i ? { ...x, value: e.target.value } : x)))} />
                <Button type="button" size="sm" variant="ghost" aria-label={`Remove choice ${i + 1}`} disabled={options.length === 1} onClick={() => setOptions((s) => s.filter((_, j) => j !== i))}><X className="size-3.5" /></Button>
              </div>
            ))}
            {errors.options && <p role="alert" className="text-support text-danger-fg">{errors.options}</p>}
            <Button type="button" size="sm" variant="outline" onClick={() => setOptions((s) => [...s, { label: '', value: '' }])}><Plus className="size-3.5" />Add choice</Button>
          </fieldset>
        )}
        <div className="flex flex-wrap gap-6">
          <div className="flex items-center gap-2"><Checkbox id="cf-required" checked={v.required} onCheckedChange={(x) => set('required', !!x)} /><OptionLabel id="cf-required">Mandatory</OptionLabel></div>
          {list.can_common && <div className="flex items-center gap-2"><Checkbox id="cf-common" checked={v.common_to_all} onCheckedChange={(x) => set('common_to_all', !!x)} /><OptionLabel id="cf-common">Show in every institute</OptionLabel></div>}
        </div>
        {errors.common_to_all && <p role="alert" className="text-support text-danger-fg">{errors.common_to_all}</p>}
        {confirm && <Alert variant="warning" title="This changes the database">{confirm} It cannot be undone from here. Press Save again to continue.</Alert>}
      </div>
    </FormDialog>
  );
}
