'use client';
import * as React from 'react';
import type { ColumnDef } from '@tanstack/react-table';
import { ArrowDown, ArrowLeft, ArrowUp, Eye, Plus, Trash2, X } from 'lucide-react';
import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Checkbox, OptionLabel } from '@/components/ui/checkbox';
import { Field } from '@/components/ui/field';
import { Input, SearchInput, Textarea } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { EmptyState, ErrorState } from '@/components/ui/states';
import { EnterpriseDataTable } from '@/components/tables/enterprise-data-table';
import { deleteDynReport, fetchDynFields, fetchDynReports, runDynReport, saveDynReport, type DynField, type DynModule, type DynReport } from '@/services/setup-screens';
import { toast } from '@/stores/toast-store';
import { ConfirmDelete } from '@/features/transport/master-screen';
import { HEAD, Loading, TABLE, TD, TH } from '@/features/finance/deposit/common';
import { useRefresh, useSave, useSetupQuery } from './common';

/** Dynamic report: saved report definitions, their results, and a builder for a new one. */
export function DynamicReportScreen() {
  const refresh = useRefresh();
  const [search, setSearch] = React.useState('');
  const [view, setView] = React.useState<{ run: number } | 'new' | null>(null);
  const [removing, setRemoving] = React.useState<DynReport | null>(null);
  const q = useSetupQuery(['dynamic-reports'], fetchDynReports);
  if (!q.ready || q.isLoading) return <Loading />;
  if (q.error || !q.data) return <ErrorState description={(q.error as Error)?.message ?? 'Could not load'} onRetry={() => q.refetch()} />;
  if (view === 'new') return <Builder modules={q.data.modules} onClose={() => setView(null)} onSaved={(id) => { refresh('dynamic-reports'); setView({ run: id }); }} />;
  if (view) return <Result id={view.run} onBack={() => setView(null)} />;
  const term = search.trim().toLowerCase();
  const rows = q.data.data.filter((r) => !term || [r.name, r.description, r.module].some((x) => x.toLowerCase().includes(term)));
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="w-72 max-w-full"><SearchInput aria-label="Search reports" placeholder="Search reports" value={search} onChange={(e) => setSearch(e.target.value)} onClear={() => setSearch('')} /></div>
        <Button onClick={() => setView('new')} disabled={!q.data.modules.length}><Plus className="size-3.5" />Add report</Button>
      </div>
      {rows.length === 0 ? <Card><EmptyState title={term ? 'Nothing matches' : 'No saved reports'} description={term ? 'Try a different search.' : 'Build a report once and run it whenever you need it.'} /></Card> : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className={`${TABLE} min-w-[40rem]`}>
              <thead className={HEAD}><tr><th className={TH}>Report name</th><th className={TH}>Module</th><th className={TH}>Description</th><th className={`${TH} w-40 text-right`}>Actions</th></tr></thead>
              <tbody className="divide-y divide-border">
                {rows.map((r) => (
                  <tr key={r.id} className="hover:bg-background/60">
                    <td className={`${TD} font-medium`}>{r.name}{r.public && <span className="ml-2"><Badge variant="info">Public</Badge></span>}</td>
                    <td className={TD}>{r.module || '-'}</td>
                    <td className={`${TD} text-text-secondary`}>{r.description}</td>
                    <td className={`${TD} text-right`}><span className="inline-flex gap-1">
                      <Button size="sm" variant="ghost" disabled={!r.runnable} title={r.runnable ? undefined : 'Its module is no longer available'} onClick={() => setView({ run: r.id })}><Eye className="size-3.5" />View</Button>
                      <Button size="sm" variant="ghost" aria-label="Delete report" disabled={!r.own} title={r.own ? undefined : 'Shared by another institute'} onClick={() => setRemoving(r)}><Trash2 className="size-3.5" /></Button>
                    </span></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}
      <ConfirmDelete open={!!removing} noun="report" onClose={() => setRemoving(null)} onConfirm={async () => {
        if (!removing) return;
        try { toast.success('Deleted', (await deleteDynReport(removing.id)).message); refresh('dynamic-reports'); } catch (err) { toast.error('Not deleted', (err as Error).message); }
      }} />
    </div>
  );
}

type Row = { id: string; values: (string | number | null)[] };

function Result({ id, onBack }: { id: number; onBack: () => void }) {
  const q = useSetupQuery(['dynamic-result', id], () => runDynReport(id));
  const columns = React.useMemo<ColumnDef<Row, any>[]>(() => (q.data?.columns ?? []).map((header, i) => ({ id: `c${i}`, header, accessorFn: (r: Row) => r.values[i] ?? '' })), [q.data]);
  const rows = React.useMemo<Row[]>(() => (q.data?.rows ?? []).map((values, i) => ({ id: String(i), values })), [q.data]);
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-3">
        <Button variant="outline" size="sm" onClick={onBack}><ArrowLeft className="size-3.5" />Back to reports</Button>
        {q.data && <div className="min-w-0"><h2 className="text-card-title text-navy">{q.data.report.name}</h2><p className="text-support text-text-secondary">{q.data.report.description}</p></div>}
      </div>
      {q.isLoading ? <Loading /> : q.error || !q.data ? <ErrorState description={(q.error as Error)?.message ?? 'Could not load'} onRetry={() => q.refetch()} /> : (
        <>
          {q.data.truncated && <Alert variant="warning" title="Long list">Only the first 5000 rows are shown. Add a condition to narrow the report.</Alert>}
          <EnterpriseDataTable columns={columns} data={rows} getRowId={(r) => r.id} exportName={q.data.report.name} searchPlaceholder="Search results" emptyTitle="No rows" emptyDescription="Nothing matches this report in the selected institute and academic year." />
        </>
      )}
    </div>
  );
}

type Condition = { field: string; op: string; value: string };
const OPS = [{ value: 'equals', label: 'Is equal to' }, { value: 'not_equals', label: 'Is not equal to' }, { value: 'less_then', label: 'Is less than' }, { value: 'grater_then', label: 'Is greater than' }];
const blank = (): Condition => ({ field: '', op: '', value: '' });

function Builder({ modules, onClose, onSaved }: { modules: DynModule[]; onClose: () => void; onSaved: (id: number) => void }) {
  const [name, setName] = React.useState('');
  const [description, setDescription] = React.useState('');
  const [isPublic, setPublic] = React.useState(false);
  const [main, setMain] = React.useState('');
  const [subs, setSubs] = React.useState<number[]>([]);
  const [selected, setSelected] = React.useState<number[]>([]);
  const [groups, setGroups] = React.useState([{ field: '', sort: 'asc' }, { field: '', sort: 'asc' }, { field: '', sort: 'asc' }]);
  const [must, setMust] = React.useState<Condition[]>([blank()]);
  const [any, setAny] = React.useState<Condition[]>([blank()]);
  const { saving, errors, submit } = useSave();
  const module = modules.find((m) => String(m.id) === main);
  const fields = useSetupQuery(['dynamic-fields', main, subs], () => fetchDynFields(Number(main), subs), !!main);
  const list: DynField[] = fields.data ?? [];
  const labelOf = (i: number) => list.find((f) => f.index === i)?.label ?? '';
  const plain = list.filter((f) => !f.aggregate).map((f) => ({ value: String(f.index), label: f.label }));

  // field positions depend on the chosen modules, so every choice based on them is cleared when the modules change
  const reset = () => { setSelected([]); setGroups((g) => g.map(() => ({ field: '', sort: 'asc' }))); setMust([blank()]); setAny([blank()]); };
  const move = (at: number, by: number) => setSelected((s) => { const next = [...s]; [next[at], next[at + by]] = [next[at + by], next[at]]; return next; });

  const send = async (e: React.FormEvent) => {
    e.preventDefault();
    let id = 0;
    const done = await submit(async () => {
      const res = await saveDynReport({ name, description, public: isPublic, main: Number(main), subs, fields: selected, group_by: groups.filter((g) => g.field), must: must.filter((c) => c.field || c.op || c.value), any: any.filter((c) => c.field || c.op || c.value) });
      id = res.data.id;
      return res;
    });
    if (done) onSaved(id);
  };

  const conditions = (title: string, helper: string, value: Condition[], set: React.Dispatch<React.SetStateAction<Condition[]>>, error?: string) => (
    <Card className="space-y-3 p-4">
      <div><h3 className="text-card-title text-navy">{title}</h3><p className="text-support text-text-secondary">{helper}</p></div>
      {value.map((c, i) => {
        const change = (k: keyof Condition, x: string) => set((s) => s.map((r, j) => (j === i ? { ...r, [k]: x } : r)));
        return (
          <div key={i} className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_12rem_minmax(0,1fr)_auto]">
            <Select aria-label={`${title}: field ${i + 1}`} value={c.field} onValueChange={(x) => change('field', x)} options={plain} placeholder="Field" disabled={!plain.length} />
            <Select aria-label={`${title}: comparison ${i + 1}`} value={c.op} onValueChange={(x) => change('op', x)} options={OPS} placeholder="Comparison" />
            <Input aria-label={`${title}: value ${i + 1}`} placeholder="Value (dates as YYYY-MM-DD)" maxLength={255} value={c.value} onChange={(e) => change('value', e.target.value)} />
            <Button type="button" size="sm" variant="ghost" aria-label="Remove condition" onClick={() => set((s) => (s.length === 1 ? [blank()] : s.filter((_, j) => j !== i)))}><X className="size-3.5" /></Button>
          </div>
        );
      })}
      {error && <p role="alert" className="text-support text-danger-fg">{error}</p>}
      {value.length < 10 && <Button type="button" size="sm" variant="outline" onClick={() => set((s) => [...s, blank()])}><Plus className="size-3.5" />Add condition</Button>}
    </Card>
  );

  return (
    <form onSubmit={send} className="space-y-4">
      <Button type="button" variant="outline" size="sm" onClick={onClose}><ArrowLeft className="size-3.5" />Back to reports</Button>
      <Card className="grid gap-3 p-4 sm:grid-cols-2">
        <Field label="Report name" required error={errors.name}>{(a) => <Input {...a} maxLength={100} value={name} onChange={(e) => setName(e.target.value)} />}</Field>
        <Field label="Module" required error={errors.main}>{(a) => <Select {...a} value={main} onValueChange={(x) => { setMain(x); setSubs([]); reset(); }} options={modules.map((m) => ({ value: String(m.id), label: m.name }))} placeholder="Choose a module" />}</Field>
        <Field label="Description" required error={errors.description} className="sm:col-span-2">{(a) => <Textarea {...a} maxLength={500} rows={2} value={description} onChange={(e) => setDescription(e.target.value)} />}</Field>
        {module && module.subs.length > 0 && (
          <fieldset className="sm:col-span-2">
            <legend className="mb-1.5 text-sm font-medium">Include details of</legend>
            <div className="flex flex-wrap gap-5">
              {module.subs.map((s) => (
                <div key={s.id} className="flex items-center gap-2">
                  <Checkbox id={`sub-${s.id}`} checked={subs.includes(s.id) || s.id === module.id} disabled={s.id === module.id} onCheckedChange={(x) => { setSubs((v) => (x ? [...v, s.id] : v.filter((i) => i !== s.id))); reset(); }} />
                  <OptionLabel id={`sub-${s.id}`}>{s.name}</OptionLabel>
                </div>
              ))}
            </div>
          </fieldset>
        )}
        <div className="flex items-center gap-2 sm:col-span-2"><Checkbox id="dyn-public" checked={isPublic} onCheckedChange={(x) => setPublic(!!x)} /><OptionLabel id="dyn-public" helper="Every institute can see and run it, each on its own data.">Public report</OptionLabel></div>
      </Card>

      {!main ? <Card><EmptyState title="Choose a module" description="Its columns, sorting and conditions appear here." /></Card>
        : fields.isLoading ? <Loading />
          : fields.error ? <ErrorState description={(fields.error as Error).message} onRetry={() => fields.refetch()} />
            : (
              <>
                <Card className="grid gap-4 p-4 lg:grid-cols-2">
                  <fieldset>
                    <legend className="mb-2 text-card-title text-navy">Columns</legend>
                    <div className="grid max-h-72 gap-2 overflow-y-auto p-1 sm:grid-cols-2">
                      {list.map((f) => (
                        <div key={f.index} className="flex items-center gap-2">
                          <Checkbox id={`col-${f.index}`} checked={selected.includes(f.index)} onCheckedChange={(x) => setSelected((s) => (x ? [...s, f.index] : s.filter((i) => i !== f.index)))} />
                          <OptionLabel id={`col-${f.index}`}>{f.label}</OptionLabel>
                        </div>
                      ))}
                    </div>
                    {errors.fields && <p role="alert" className="mt-1 text-support text-danger-fg">{errors.fields}</p>}
                  </fieldset>
                  <div>
                    <h3 className="mb-2 text-card-title text-navy">Column order</h3>
                    {selected.length === 0 ? <p className="text-sm text-text-secondary">Tick the columns you want. They appear here in the order of the report.</p> : (
                      <ol className="max-h-72 space-y-1 overflow-y-auto">
                        {selected.map((i, at) => (
                          <li key={i} className="flex items-center gap-2 rounded-control border border-border px-3 py-1">
                            <span className="min-w-0 flex-1 truncate text-sm">{at + 1}. {labelOf(i)}</span>
                            <Button type="button" size="sm" variant="ghost" aria-label={`Move ${labelOf(i)} up`} disabled={at === 0} onClick={() => move(at, -1)}><ArrowUp className="size-3.5" /></Button>
                            <Button type="button" size="sm" variant="ghost" aria-label={`Move ${labelOf(i)} down`} disabled={at === selected.length - 1} onClick={() => move(at, 1)}><ArrowDown className="size-3.5" /></Button>
                          </li>
                        ))}
                      </ol>
                    )}
                  </div>
                </Card>
                <Card className="space-y-3 p-4">
                  <div><h3 className="text-card-title text-navy">Group and sort</h3><p className="text-support text-text-secondary">Optional. Rows with the same value are combined and listed in the chosen order.</p></div>
                  <div className="grid gap-3 md:grid-cols-3">
                    {groups.map((g, i) => {
                      const change = (k: 'field' | 'sort', x: string) => setGroups((s) => s.map((r, j) => (j === i ? { ...r, [k]: x } : r)));
                      return (
                        <div key={i} className="space-y-2">
                          <Select aria-label={`Group by ${i + 1}`} value={g.field || 'none'} onValueChange={(x) => change('field', x === 'none' ? '' : x)} options={[{ value: 'none', label: `Group ${i + 1}: none` }, ...plain]} />
                          {g.field && <Select aria-label={`Sort order ${i + 1}`} value={g.sort} onValueChange={(x) => change('sort', x)} options={[{ value: 'asc', label: 'Ascending' }, { value: 'desc', label: 'Descending' }]} />}
                        </div>
                      );
                    })}
                  </div>
                </Card>
                {conditions('All conditions', 'Every one of these must be true.', must, setMust, errors.must)}
                {conditions('Any conditions', 'At least one of these must be true.', any, setAny, errors.any)}
                <div className="flex justify-end gap-2">
                  <Button type="button" variant="outline" onClick={onClose}>Cancel</Button>
                  <Button type="submit" loading={saving}>Save and view</Button>
                </div>
              </>
            )}
    </form>
  );
}
