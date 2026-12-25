'use client';
import * as React from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Plus } from 'lucide-react';
import { Alert } from '@/components/ui/alert';
import { Badge, StatusBadge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Field } from '@/components/ui/field';
import { Input, Textarea } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { FormDialog, RowActions, run, TableCard, THEAD, th } from '@/features/inventory/common';
import { ConfirmDelete } from '@/features/transport/master-screen';
import { fmtInt } from '@/lib/mock/gen';
import { addMappings, deleteMapping, fetchMappings, renameMapping, type MappingType, type MappingValue } from '@/services/lms';
import { useLive } from '@/hooks/use-live';
import { useScope } from './common';

const NEW = 'new';

/** LMS mappings are the tags questions and content are labelled with, such as "Blooms Taxonomy" and its values. */
export function MappingScreen() {
  const qc = useQueryClient();
  const { ready } = useLive();
  const scope = useScope('topic', 'none');
  const params = { chapter_id: scope.topic ? undefined : scope.chapter, topic_id: scope.topic };
  const q = useQuery({ queryKey: ['live', 'lms-mappings', params], queryFn: () => fetchMappings(params), enabled: ready });
  const types = q.data?.data ?? [];
  const where = q.data?.meta.scope ?? 'global';
  const keys = ['lms-mappings'];

  const [adding, setAdding] = React.useState(false);
  const [typeSel, setTypeSel] = React.useState(NEW);
  const [typeName, setTypeName] = React.useState('');
  const [valuesText, setValuesText] = React.useState('');
  const [renaming, setRenaming] = React.useState<MappingValue | null>(null);
  const [name, setName] = React.useState('');
  const [active, setActive] = React.useState(true);
  const [removing, setRemoving] = React.useState<MappingValue | null>(null);
  const [saving, setSaving] = React.useState(false);

  const openAdd = (typeId?: number) => { setTypeSel(typeId ? String(typeId) : NEW); setTypeName(''); setValuesText(''); setAdding(true); };
  const openRename = (r: MappingValue) => { setName(r.name); setActive(r.active); setRenaming(r); };
  const scopeLabel = where === 'topic' ? 'this topic' : where === 'chapter' ? 'this chapter' : 'all content';

  const row = (r: MappingValue, isType: boolean) => (
    <tr key={r.id} className={isType ? 'bg-background/60' : 'hover:bg-background/60'}>
      <td className={`px-4 py-2.5 ${isType ? 'font-semibold text-navy' : 'pl-10'}`}>{r.name}</td>
      <td className="px-4 py-2.5 text-right">{r.used ? fmtInt(r.used) : '-'}</td>
      <td className="px-4 py-2.5"><StatusBadge status={r.active ? 'Active' : 'Inactive'} /></td>
      <td className="whitespace-nowrap px-4 py-2.5 text-right">
        {isType && <Button size="sm" variant="ghost" aria-label={`Add values to ${r.name}`} onClick={() => openAdd(r.id)}><Plus className="size-3.5" /></Button>}
        <RowActions noun="mapping" onEdit={() => openRename(r)} onDelete={() => setRemoving(r)} />
      </td>
    </tr>
  );

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-text-secondary">Tags that questions and content are labelled with, for example a taxonomy and its levels. Pick a chapter or topic to see the tags made only for it.</p>
        <Button type="button" onClick={() => openAdd()}><Plus className="size-3.5" />Add mapping</Button>
      </div>
      {scope.picker}
      {where === 'global' && <Alert variant="warning">Global mappings are shared by every institute on this system. A change here is seen by all of them.</Alert>}
      <p className="text-sm text-text-secondary">Showing mappings for <Badge variant="info">{where === 'global' ? 'All content' : where === 'chapter' ? 'One chapter' : 'One topic'}</Badge></p>
      <TableCard loading={!ready || q.isLoading} error={q.error as Error | null} onRetry={() => q.refetch()} empty={types.length === 0} emptyTitle="No mappings" emptyText={`No mappings are set up for ${scopeLabel} yet.`}>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm tabular" style={{ minWidth: '40rem' }}>
            <thead className={THEAD}><tr><th className={th}>Mapping</th><th className={`${th} text-right`}>Used by</th><th className={th}>Status</th><th className={`${th} text-right`}>Actions</th></tr></thead>
            <tbody className="divide-y divide-border">
              {types.flatMap((t: MappingType) => [row(t, true), ...t.values.map((v) => row(v, false))])}
            </tbody>
          </table>
        </div>
      </TableCard>
      <FormDialog
        open={adding} title="Add mapping" onClose={() => setAdding(false)} saving={saving}
        onSubmit={async (e) => {
          e.preventDefault(); setSaving(true);
          const body = { ...(typeSel === NEW ? { name: typeName } : { type_id: Number(typeSel) }), values: valuesText.split('\n'), chapter_id: scope.topic ? undefined : scope.chapter, topic_id: scope.topic };
          const ok = await run(() => addMappings(body), qc, keys, 'Saved');
          setSaving(false); if (ok) setAdding(false);
        }}
      >
        <Field label="Mapping type" required>{(a) => <Select {...a} value={typeSel} onValueChange={setTypeSel} options={[{ value: NEW, label: 'A new mapping type' }, ...types.map((t) => ({ value: String(t.id), label: t.name }))]} />}</Field>
        {typeSel === NEW && <Field label="New type name" required>{(a) => <Input {...a} required maxLength={500} value={typeName} onChange={(e) => setTypeName(e.target.value)} />}</Field>}
        <Field label="Values" required helper={`One per line. Added to ${scopeLabel}. Values that already exist are skipped.`}>{(a) => <Textarea {...a} rows={5} required value={valuesText} onChange={(e) => setValuesText(e.target.value)} />}</Field>
      </FormDialog>
      <FormDialog
        open={!!renaming} title="Edit mapping" onClose={() => setRenaming(null)} saving={saving}
        onSubmit={async (e) => {
          e.preventDefault(); if (!renaming) return; setSaving(true);
          const ok = await run(() => renameMapping(renaming.id, { name, active }), qc, keys, 'Saved');
          setSaving(false); if (ok) setRenaming(null);
        }}
      >
        <Field label="Name" required>{(a) => <Input {...a} required maxLength={500} value={name} onChange={(e) => setName(e.target.value)} />}</Field>
        <Field label="Status" helper="Inactive mappings are hidden when labelling new questions.">{(a) => <Select {...a} value={active ? '1' : '0'} onValueChange={(v) => setActive(v === '1')} options={[{ value: '1', label: 'Active' }, { value: '0', label: 'Inactive' }]} />}</Field>
      </FormDialog>
      <ConfirmDelete open={!!removing} noun="mapping" onClose={() => setRemoving(null)} onConfirm={async () => { if (removing) await run(() => deleteMapping(removing.id), qc, keys, 'Deleted'); }} />
    </div>
  );
}
