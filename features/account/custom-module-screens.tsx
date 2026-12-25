'use client';
import * as React from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { AlertTriangle, ArrowLeft, CheckCircle2, CircleDashed, Database, Pencil, Plus, Settings2, Trash2 } from 'lucide-react';
import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { EmptyState, ErrorState } from '@/components/ui/states';
import { useLive } from '@/hooks/use-live';
import { LiveError } from '@/lib/api/live';
import { fmtInt } from '@/lib/mock/gen';
import {
  addCmColumn, applyCmPlan, createCmModule, deleteCmColumn, deleteCmModule, fetchCmModule, fetchCmModules, fetchCmOptions, fetchCmPlan, updateCmColumn, updateCmModule,
  type CmColumn, type CmColumnBody, type CmModuleBody, type CmModuleDetail,
} from '@/services/custom-module';
import { toast } from '@/stores/toast-store';
import { FormDialog } from '@/features/exam/common';
import { HEAD, Loading, TABLE, TD, TH } from '@/features/finance/deposit/common';

const NONE = 'none';
const FIELD_LABEL: Record<string, string> = {
  'text-field': 'Text', 'text-area': 'Long text', number: 'Number', date: 'Date', email: 'Email address', mobile: 'Mobile number', 'drop-down': 'Drop-down', checkbox: 'Tick boxes', 'radio-button': 'Radio buttons', File: 'File',
};
const TYPE_LABEL: Record<string, string> = {
  varchar: 'Short text (varchar)', text: 'Long text (text)', tinytext: 'Small text (tinytext)', integer: 'Whole number (integer)', bigint: 'Large whole number (bigint)', float: 'Decimal (float)', date: 'Date', datetime: 'Date and time',
};
const CHOICE_FIELDS = ['drop-down', 'checkbox', 'radio-button'];

/** Messages of a failed save, by field name, for the form. */
function fieldErrors(err: unknown): Record<string, string> {
  if (err instanceof LiveError && err.fields) return Object.fromEntries(Object.entries(err.fields).map(([k, v]) => [k, v[0]]));
  return {};
}

export function CustomModuleScreen() {
  const { ready, institute_id } = useLive();
  const [openId, setOpenId] = React.useState<number | null>(null);
  const [creating, setCreating] = React.useState(false);
  const q = useQuery({ queryKey: ['live', 'cm-modules', institute_id], queryFn: fetchCmModules, enabled: ready, staleTime: 0, retry: false });
  const qc = useQueryClient();
  const refresh = () => qc.invalidateQueries({ queryKey: ['live', 'cm-modules'] });
  if (openId !== null) return <ModuleDetail id={openId} onBack={() => { setOpenId(null); refresh(); }} />;
  const modules = q.data ?? [];
  return (
    <div className="space-y-4">
      <p className="max-w-3xl text-sm text-text-secondary">Make a data-entry page without code. Name the page, choose where it sits in the menu, add its columns, then create the table. The page appears in the menu for your profile; give other profiles access from User Profile Masters.</p>
      <Alert variant="info" title="Changes to the database are never automatic">Saving a module or its columns only changes the definition. The table changes when you press Create table or Apply changes, after a preview of the exact statements. A table that holds rows is never dropped: removing the module keeps it under an archive name.</Alert>
      <div className="flex justify-end"><Button onClick={() => setCreating(true)}><Plus className="size-3.5" />New module</Button></div>
      {q.isLoading || !ready ? <Loading /> : q.error ? <ErrorState description={(q.error as Error).message} onRetry={() => q.refetch()} /> : modules.length === 0 ? (
        <Card><EmptyState title="No custom modules yet" description="Create the first one with New module." /></Card>
      ) : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className={`${TABLE} min-w-[52rem]`}>
              <thead className={HEAD}><tr><th className={TH}>Module</th><th className={TH}>Table</th><th className={TH}>Menu</th><th className={`${TH} text-right`}>Columns</th><th className={TH}>Table state</th><th className={`${TH} w-28 text-right`}>Manage</th></tr></thead>
              <tbody className="divide-y divide-border">
                {modules.map((m) => (
                  <tr key={m.id} className="hover:bg-background/60">
                    <td className={TD}><span className="font-medium text-navy">{m.module_name}</span><span className="ml-2 text-support text-text-secondary">{m.module_type === 'MASTER' ? 'Master' : 'Entry'}</span>{m.own_screen && <Badge variant="info" className="ml-2">Own screen</Badge>}</td>
                    <td className={`${TD} font-mono text-support`}>{m.table_name}</td>
                    <td className={TD}>{m.display_under ?? '-'}</td>
                    <td className={`${TD} text-right`}>{fmtInt(m.columns)}</td>
                    <td className={TD}>{m.table_exists ? <Badge variant="success"><CheckCircle2 className="size-3" aria-hidden />Created</Badge> : <Badge variant="warning"><CircleDashed className="size-3" aria-hidden />Not created</Badge>}</td>
                    <td className={`${TD} text-right`}><Button size="sm" variant="outline" onClick={() => setOpenId(m.id)}><Settings2 className="size-3.5" />Open</Button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}
      {creating && <ModuleDialog onClose={() => setCreating(false)} onSaved={(id) => { setCreating(false); refresh(); if (id) setOpenId(id); }} />}
    </div>
  );
}

// ───────────────────────────── one module ─────────────────────────────

function ModuleDetail({ id, onBack }: { id: number; onBack: () => void }) {
  const qc = useQueryClient();
  const { ready, institute_id } = useLive();
  const [editing, setEditing] = React.useState(false);
  const [column, setColumn] = React.useState<CmColumn | 'new' | null>(null);
  const [removing, setRemoving] = React.useState(false);
  const [applying, setApplying] = React.useState(false);
  const m = useQuery({ queryKey: ['live', 'cm-module', institute_id, id], queryFn: () => fetchCmModule(id), enabled: ready, staleTime: 0, retry: false });
  const refresh = () => { qc.invalidateQueries({ queryKey: ['live', 'cm-module'] }); qc.invalidateQueries({ queryKey: ['live', 'cm-plan'] }); qc.invalidateQueries({ queryKey: ['live', 'cm-modules'] }); };
  const d = m.data;
  const removeColumn = async (c: CmColumn) => {
    try { const res = await deleteCmColumn(id, c.id); toast.success('Column removed', res.message); refresh(); } catch (err) { toast.error('Not removed', (err as Error).message); }
  };
  return (
    <div className="space-y-4">
      <div><Button variant="ghost" size="sm" onClick={onBack}><ArrowLeft className="size-3.5" />All modules</Button></div>
      {m.isLoading || !ready ? <Loading /> : m.error || !d ? <ErrorState description={(m.error as Error)?.message ?? 'Module not found'} onRetry={() => m.refetch()} /> : (
        <>
          <Card className="p-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0">
                <h2 className="text-section text-navy">{d.module_name}</h2>
                <p className="mt-0.5 text-support text-text-secondary">{d.module_type === 'MASTER' ? 'Master' : 'Entry'} page · table <span className="font-mono">{d.table_name}</span> · link <span className="font-mono">{d.access_link}</span>{d.syear_wise ? ' · one set of records per academic year' : ''}{d.helper_function ? ` · picker: ${d.helper_function}` : ''}</p>
              </div>
              <Button variant="outline" size="sm" onClick={() => setEditing(true)}><Pencil className="size-3.5" />Edit details</Button>
            </div>
            {d.own_screen && <div className="mt-3"><Alert variant="info" title="This page has its own screen in the new web">Its data is handled by that screen, so changes here only matter for the old ERP.</Alert></div>}
          </Card>

          <Card className="overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-background px-4 py-2.5">
              <span className="font-semibold text-navy">Columns</span>
              <Button size="sm" onClick={() => setColumn('new')}><Plus className="size-3.5" />Add column</Button>
            </div>
            {d.columns.length === 0 ? <EmptyState title="No columns" description="Add the fields people will fill in." /> : (
              <div className="overflow-x-auto">
                <table className={`${TABLE} min-w-[46rem]`}>
                  <thead className={HEAD}><tr><th className={TH}>Column</th><th className={TH}>Stored as</th><th className={TH}>Entered as</th><th className={TH}>Required</th><th className={TH}>Default</th><th className={`${TH} w-28 text-right`}>Edit</th></tr></thead>
                  <tbody className="divide-y divide-border">
                    {d.columns.map((c) => (
                      <tr key={c.id} className="hover:bg-background/60">
                        <td className={`${TD} font-mono text-support`}>{c.column_name}</td>
                        <td className={TD}>{TYPE_LABEL[c.type] ?? c.type}{c.type === 'varchar' && c.length ? ` (${c.length})` : ''}</td>
                        <td className={TD}>{c.managed ? <Badge variant="neutral">Kept by the system</Badge> : <>{FIELD_LABEL[c.field_type] ?? c.field_type}{c.options.length > 0 && <span className="ml-1 text-support text-text-secondary">({c.options.join(', ')})</span>}</>}</td>
                        <td className={TD}>{c.not_null ? 'Yes' : 'No'}</td>
                        <td className={TD}>{c.default ?? '-'}</td>
                        <td className={`${TD} text-right`}>{!c.managed && (<span className="inline-flex gap-1">
                          <Button size="sm" variant="ghost" aria-label={`Edit ${c.column_name}`} onClick={() => setColumn(c)}><Pencil className="size-3.5" /></Button>
                          <Button size="sm" variant="ghost" aria-label={`Remove ${c.column_name}`} onClick={() => removeColumn(c)}><Trash2 className="size-3.5" /></Button></span>)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Card>

          <PlanCard id={id} detail={d} onApply={() => setApplying(true)} />

          <Card className="border-danger/30 p-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div><p className="font-semibold text-navy">Remove this module</p><p className="text-support text-text-secondary">Removes the page from the menu and the rights on it. {d.rows > 0 ? `Its table holds ${fmtInt(d.rows)} ${d.rows === 1 ? 'row' : 'rows'}, so it is kept under an archive name.` : 'An empty table is dropped.'}</p></div>
              <Button variant="destructive" disabled={d.own_screen} onClick={() => setRemoving(true)}><Trash2 className="size-3.5" />Remove module</Button>
            </div>
          </Card>

          {editing && <ModuleDialog module={d} onClose={() => setEditing(false)} onSaved={() => { setEditing(false); refresh(); }} />}
          {column && <ColumnDialog moduleId={id} column={column === 'new' ? null : column} onClose={() => setColumn(null)} onSaved={() => { setColumn(null); refresh(); }} />}
          {applying && <ApplyDialog id={id} onClose={() => setApplying(false)} onDone={() => { setApplying(false); refresh(); }} />}
          {removing && <RemoveDialog detail={d} onClose={() => setRemoving(false)} onDone={() => { setRemoving(false); refresh(); onBack(); }} />}
        </>
      )}
    </div>
  );
}

function PlanCard({ id, detail, onApply }: { id: number; detail: CmModuleDetail; onApply: () => void }) {
  const { ready, institute_id } = useLive();
  const q = useQuery({ queryKey: ['live', 'cm-plan', institute_id, id], queryFn: () => fetchCmPlan(id), enabled: ready, staleTime: 0, retry: false });
  const p = q.data;
  return (
    <Card className="overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-background px-4 py-2.5">
        <span className="inline-flex items-center gap-2 font-semibold text-navy"><Database className="size-4" aria-hidden />Database table</span>
        {p && p.statements.length > 0 && p.blockers.length === 0 && <Button size="sm" onClick={onApply}>{p.exists ? 'Apply changes' : 'Create table'}</Button>}
      </div>
      <div className="space-y-3 p-4">
        {q.isLoading ? <Loading /> : q.error || !p ? <ErrorState description={(q.error as Error)?.message ?? 'No preview'} onRetry={() => q.refetch()} /> : (
          <>
            {p.blockers.map((b) => <Alert key={b} variant="warning">{b}</Alert>)}
            {p.blockers.length === 0 && p.statements.length === 0 && <Alert variant="success" title="The table matches this module">{fmtInt(p.rows)} {p.rows === 1 ? 'row is' : 'rows are'} stored. Nothing to change.</Alert>}
            {p.statements.length > 0 && (
              <>
                <p className="text-sm text-text-secondary">
                  {!p.exists ? `Preview: the table ${p.table} does not exist yet. Pressing Create table runs this statement and adds the page to the menu.`
                    : `Preview of the changes to ${p.table}, which holds ${fmtInt(p.rows)} ${p.rows === 1 ? 'row' : 'rows'}. Nothing has been run.`}
                </p>
                {p.add.length > 0 && <p className="text-sm"><span className="font-medium">Add:</span> {p.add.map((a) => `${a.column} (${a.type})`).join(', ')}</p>}
                {p.modify.length > 0 && <p className="text-sm"><span className="font-medium">Change:</span> {p.modify.map((a) => `${a.column} ${a.from} to ${a.to}${a.risky ? ' (risky)' : ''}`).join(', ')}</p>}
                {p.drop.length > 0 && <p className="text-sm"><span className="font-medium">Drop:</span> {p.drop.map((a) => `${a.column}${a.filled_rows ? ` (${fmtInt(a.filled_rows)} filled)` : ''}`).join(', ')}</p>}
                {(p.needs_confirm_drop || p.needs_confirm_modify) && <Alert variant="warning" title="Needs your confirmation">{p.needs_confirm_drop ? 'A column that holds data would be dropped. ' : ''}{p.needs_confirm_modify ? 'A column type or size would change on a table that holds rows. ' : ''}You will be asked to confirm.</Alert>}
                <pre className="max-h-72 overflow-auto rounded-control border border-border bg-background p-3 font-mono text-support text-foreground">{p.statements.join(';\n\n')};</pre>
              </>
            )}
            {detail.menu_id && <p className="text-support text-text-secondary">Menu page: id {detail.menu_id}.</p>}
          </>
        )}
      </div>
    </Card>
  );
}

function ApplyDialog({ id, onClose, onDone }: { id: number; onClose: () => void; onDone: () => void }) {
  const { institute_id } = useLive();
  const q = useQuery({ queryKey: ['live', 'cm-plan', institute_id, id], queryFn: () => fetchCmPlan(id), staleTime: 0 });
  const p = q.data;
  const [drop, setDrop] = React.useState(false);
  const [modify, setModify] = React.useState(false);
  const [saving, setSaving] = React.useState(false);
  const blocked = !p || (p.needs_confirm_drop && !drop) || (p.needs_confirm_modify && !modify);
  const go = async () => {
    setSaving(true);
    try { const res = await applyCmPlan(id, { confirm_drop: drop, confirm_modify: modify }); toast.success('Database updated', res.message); onDone(); }
    catch (err) { toast.error('Not applied', (err as Error).message); } finally { setSaving(false); }
  };
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent size="sm" title={p?.exists ? 'Apply changes to the table' : 'Create the table'} description="This changes the database. It cannot be undone from here."
        footer={<><Button variant="outline" onClick={onClose}>Back</Button><Button loading={saving} disabled={blocked} onClick={go}>{p?.exists ? 'Apply changes' : 'Create table'}</Button></>}>
        {!p ? <Loading /> : (
          <div className="space-y-3 text-sm">
            <p>{p.exists ? <>Table <span className="font-mono">{p.table}</span> ({fmtInt(p.rows)} {p.rows === 1 ? 'row' : 'rows'}) will be altered.</> : <>Table <span className="font-mono">{p.table}</span> will be created and the page added to the menu.</>}</p>
            {p.needs_confirm_drop && <label className="flex items-start gap-2"><Checkbox checked={drop} onCheckedChange={(v) => setDrop(v === true)} /><span>I understand the data in {p.drop.filter((x) => x.filled_rows > 0).map((x) => x.column).join(', ')} will be deleted.</span></label>}
            {p.needs_confirm_modify && <label className="flex items-start gap-2"><Checkbox checked={modify} onCheckedChange={(v) => setModify(v === true)} /><span>I understand the type or size of {p.modify.filter((x) => x.risky).map((x) => x.column).join(', ')} will change and values may be cut or converted.</span></label>}
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}

function RemoveDialog({ detail, onClose, onDone }: { detail: CmModuleDetail; onClose: () => void; onDone: () => void }) {
  const [name, setName] = React.useState('');
  const [saving, setSaving] = React.useState(false);
  const ok = name.trim().toLowerCase() === detail.table_name.toLowerCase();
  const go = async () => {
    setSaving(true);
    try { const res = await deleteCmModule(detail.id, name.trim()); toast.success('Module removed', res.message); onDone(); }
    catch (err) { toast.error('Not removed', (err as Error).message); } finally { setSaving(false); }
  };
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent size="sm" title={`Remove ${detail.module_name}`} description="The page leaves the menu and its rights are deleted."
        footer={<><Button variant="outline" onClick={onClose}>Back</Button><Button variant="destructive" loading={saving} disabled={!ok} onClick={go}>Remove module</Button></>}>
        <div className="space-y-3 text-sm">
          <Alert variant={detail.rows > 0 ? 'warning' : 'info'}>{detail.rows > 0 ? `The table holds ${fmtInt(detail.rows)} ${detail.rows === 1 ? 'row' : 'rows'}. It is not dropped: it is renamed to an archive table so the data stays in the database.` : detail.table_exists ? 'The table is empty and will be dropped.' : 'The table was never created.'}</Alert>
          <Field label={`Type ${detail.table_name} to confirm`} required>{(a) => <Input {...a} autoComplete="off" value={name} onChange={(e) => setName(e.target.value)} />}</Field>
        </div>
      </DialogContent>
    </Dialog>
  );
}

// ───────────────────────────── forms ─────────────────────────────

function ModuleDialog({ module, onClose, onSaved }: { module?: CmModuleDetail; onClose: () => void; onSaved: (id?: number) => void }) {
  const { ready } = useLive();
  const [name, setName] = React.useState(module?.module_name ?? '');
  const [type, setType] = React.useState(module?.module_type ?? 'ENTRY');
  const [under, setUnder] = React.useState(module?.display_under ? String(module.display_under) : '');
  const [sub, setSub] = React.useState(module?.level_2 ? String(module.level_2) : NONE);
  const [table, setTable] = React.useState(module ? module.table_name.replace(/^Z_/, '') : '');
  const [link, setLink] = React.useState(module?.access_link ?? '');
  const [icon, setIcon] = React.useState(module?.icon ?? '');
  const [helper, setHelper] = React.useState(module?.helper_function ?? NONE);
  const [syear, setSyear] = React.useState(module?.syear_wise ?? false);
  const [saving, setSaving] = React.useState(false);
  const [errors, setErrors] = React.useState<Record<string, string>>({});
  const opts = useQuery({ queryKey: ['live', 'cm-options', under], queryFn: () => fetchCmOptions(under ? Number(under) : undefined), enabled: ready, staleTime: 60_000 });
  const locked = !!module?.table_exists;
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const bad: Record<string, string> = {};
    if (!name.trim()) bad.module_name = 'Enter the module name.';
    if (!under) bad.display_under = 'Choose where the page sits in the menu.';
    if (!locked && !/^[A-Za-z0-9_ ]{2,34}$/.test(table.trim().replace(/^z_/i, ''))) bad.table_name = 'Use 2 to 34 letters, digits or underscores.';
    setErrors(bad);
    if (Object.keys(bad).length) return;
    const body: CmModuleBody = {
      module_name: name.trim(), module_type: type, display_under: Number(under), level_2: sub === NONE ? null : Number(sub), table_name: table.trim(), access_link: link.trim() || undefined,
      icon: icon.trim() || undefined, helper_function: helper === NONE ? undefined : helper, syear_wise: syear,
    };
    setSaving(true);
    try {
      if (module) { const res = await updateCmModule(module.id, body); toast.success('Module saved', res.message); onSaved(); }
      else { const res = await createCmModule(body); toast.success('Module saved', res.message); onSaved(res.data.id); }
    } catch (err) { setErrors(fieldErrors(err)); toast.error('Not saved', (err as Error).message); } finally { setSaving(false); }
  };
  return (
    <FormDialog open size="md" title={module ? 'Edit module' : 'New module'} onClose={onClose} onSubmit={submit} saving={saving}>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Module name" required error={errors.module_name}>{(a) => <Input {...a} maxLength={100} value={name} onChange={(e) => setName(e.target.value)} />}</Field>
        <Field label="Page type" required error={errors.module_type}>{(a) => <Select id={a.id} value={type} onValueChange={(v) => setType(v as 'ENTRY' | 'MASTER')} options={[{ value: 'ENTRY', label: 'Entry' }, { value: 'MASTER', label: 'Master' }]} />}</Field>
        <Field label="Display under" required error={errors.display_under}>{(a) => <Select id={a.id} value={under} onValueChange={(v) => { setUnder(v); setSub(NONE); }} placeholder="Choose a menu" options={(opts.data?.display_under ?? []).map((o) => ({ value: String(o.id), label: o.name }))} />}</Field>
        <Field label="Sub menu" error={errors.level_2}>{(a) => <Select id={a.id} value={sub} onValueChange={setSub} options={[{ value: NONE, label: 'Directly under the menu' }, ...(opts.data?.level_2 ?? []).map((o) => ({ value: String(o.id), label: o.name }))]} />}</Field>
        <Field label="Table name" required={!locked} error={errors.table_name} helper={locked ? 'The table exists, so its name cannot change.' : 'Stored as Z_ followed by this name, in lowercase.'}>
          {(a) => <Input {...a} maxLength={36} disabled={locked} value={locked ? module?.table_name : table} onChange={(e) => setTable(e.target.value)} />}
        </Field>
        <Field label="Page link" error={errors.access_link} helper="Leave empty to make it from the name, for example canteen_item.index.">{(a) => <Input {...a} maxLength={70} value={link} onChange={(e) => setLink(e.target.value)} />}</Field>
        <Field label="Menu icon" error={errors.icon} helper="An icon class, for example mdi mdi-food.">{(a) => <Input {...a} maxLength={60} value={icon} onChange={(e) => setIcon(e.target.value)} />}</Field>
        <Field label="Picker" error={errors.helper_function} helper="Adds class, student or employee pick lists to the form.">{(a) => <Select id={a.id} value={helper} onValueChange={setHelper} options={[{ value: NONE, label: 'None' }, ...(opts.data?.helpers ?? []).map((h) => ({ value: h, label: h.replace(/,/g, ' › ') }))]} />}</Field>
      </div>
      <label className="flex items-center gap-2 text-sm"><Checkbox checked={syear} onCheckedChange={(v) => setSyear(v === true)} />Keep a separate set of records for each academic year</label>
    </FormDialog>
  );
}

function ColumnDialog({ moduleId, column, onClose, onSaved }: { moduleId: number; column: CmColumn | null; onClose: () => void; onSaved: () => void }) {
  const { ready } = useLive();
  const opts = useQuery({ queryKey: ['live', 'cm-options', ''], queryFn: () => fetchCmOptions(), enabled: ready, staleTime: 60_000 });
  const [name, setName] = React.useState(column?.column_name ?? '');
  const [field, setField] = React.useState(column?.field_type ?? 'text-field');
  const [type, setType] = React.useState(column?.type ?? 'varchar');
  const [len, setLen] = React.useState(column?.type === 'varchar' && column.length ? String(column.length) : '255');
  const [choices, setChoices] = React.useState((column?.options ?? []).join(', '));
  const [def, setDef] = React.useState(column?.default ?? '');
  const [req, setReq] = React.useState(column?.not_null ?? false);
  const [saving, setSaving] = React.useState(false);
  const [errors, setErrors] = React.useState<Record<string, string>>({});
  // pick a sensible stored type when the entry control changes
  const chooseField = (f: string) => {
    setField(f);
    if (f === 'number' && !['integer', 'bigint', 'float', 'varchar'].includes(type)) setType('integer');
    else if (f === 'date' && !['date', 'datetime', 'varchar'].includes(type)) setType('date');
    else if (!['number', 'date'].includes(f) && !['varchar', 'text', 'tinytext'].includes(type)) setType('varchar');
  };
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const bad: Record<string, string> = {};
    if (!/^[A-Za-z][A-Za-z0-9_ ]{0,40}$/.test(name.trim())) bad.column_name = 'Start with a letter; use letters, digits, spaces or underscores.';
    const list = choices.split(',').map((c) => c.trim()).filter(Boolean);
    if (CHOICE_FIELDS.includes(field) && list.length === 0) bad.options = 'Add at least one choice, separated by commas.';
    const n = Number(len);
    if (type === 'varchar' && (!Number.isInteger(n) || n < 1 || n > 1000)) bad.length = 'Enter a length from 1 to 1000.';
    setErrors(bad);
    if (Object.keys(bad).length) return;
    const body: CmColumnBody = { column_name: name.trim(), type, field_type: field, not_null: req, ...(type === 'varchar' ? { length: n } : {}), ...(CHOICE_FIELDS.includes(field) ? { options: list } : {}), ...(def.trim() ? { default: def.trim() } : {}) };
    setSaving(true);
    try {
      const res = column ? await updateCmColumn(moduleId, column.id, body) : await addCmColumn(moduleId, body);
      toast.success('Column saved', res.message); onSaved();
    } catch (err) { setErrors(fieldErrors(err)); toast.error('Not saved', (err as Error).message); } finally { setSaving(false); }
  };
  return (
    <FormDialog open size="md" title={column ? 'Edit column' : 'Add column'} onClose={onClose} onSubmit={submit} saving={saving}>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Column name" required error={errors.column_name} helper="Stored in lowercase with underscores.">{(a) => <Input {...a} maxLength={41} value={name} onChange={(e) => setName(e.target.value)} />}</Field>
        <Field label="Entered as" required error={errors.field_type}>{(a) => <Select id={a.id} value={field} onValueChange={chooseField} options={(opts.data?.field_types ?? Object.keys(FIELD_LABEL)).map((f) => ({ value: f, label: FIELD_LABEL[f] ?? f }))} />}</Field>
        <Field label="Stored as" required error={errors.type}>{(a) => <Select id={a.id} value={type} onValueChange={setType} options={(opts.data?.column_types ?? Object.keys(TYPE_LABEL)).map((t) => ({ value: t, label: TYPE_LABEL[t] ?? t }))} />}</Field>
        {type === 'varchar' && <Field label="Length" required error={errors.length}>{(a) => <Input {...a} type="number" inputMode="numeric" min={1} max={1000} value={len} onChange={(e) => setLen(e.target.value)} />}</Field>}
        {CHOICE_FIELDS.includes(field) && <div className="sm:col-span-2"><Field label="Choices" required error={errors.options} helper="Separate the choices with commas.">{(a) => <Input {...a} value={choices} onChange={(e) => setChoices(e.target.value)} />}</Field></div>}
        {!['text', 'tinytext'].includes(type) && <Field label="Default value" error={errors.default}>{(a) => <Input {...a} maxLength={191} value={def} onChange={(e) => setDef(e.target.value)} />}</Field>}
      </div>
      <label className="flex items-center gap-2 text-sm"><Checkbox checked={req} onCheckedChange={(v) => setReq(v === true)} />This field is required</label>
      <Alert variant="info"><span className="inline-flex items-center gap-1"><AlertTriangle className="size-3.5" aria-hidden />Saving only changes the definition. The table changes when you apply the changes.</span></Alert>
    </FormDialog>
  );
}
