'use client';
import * as React from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ChevronDown, ChevronLeft, ChevronRight, Download, Eye, MoreHorizontal, Pencil, Plus, Search, Tags, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { ConfirmDialog, Dialog, DialogContent } from '@/components/ui/dialog';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { Field } from '@/components/ui/field';
import { Input, Textarea } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { EmptyState, ErrorState } from '@/components/ui/states';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useLive } from '@/hooks/use-live';
import { fmtInt } from '@/lib/mock/gen';
import { cn } from '@/lib/utils';
import {
  deleteLibraryRow, exportLibrary, fetchLibrary, fetchLibraryMeta, renameCategory, saveLibraryRow,
  type LibraryKind, type LibraryMeta, type LibraryRow,
} from '@/services/role-library';
import { toast } from '@/stores/toast-store';
import { downloadCsv } from './csv';
import { LIBRARY_TABS, type LibraryField, type LibraryTab } from './role-library-config';

const ALL = 'all';
const NONE = 'none';
const text = (v: string | number | null | undefined) => (v === null || v === undefined ? '' : String(v));
const options = (values: string[], all: string) => [{ value: ALL, label: all }, ...values.map((v) => ({ value: v, label: v }))];

/** The role name is stored as an id on a task, so show the name it came with. */
const cell = (row: LibraryRow, field: LibraryField) => text(row[field.type === 'role' ? 'jobrole' : field.key]) || '-';

/** People & Competency > Capability Intelligence > Roles, Tasks & Skills. */
export function RoleLibraryScreen() {
  const qc = useQueryClient();
  const { ready } = useLive();
  const [kind, setKind] = React.useState<LibraryKind>('jobrole');
  const meta = useQuery({ queryKey: ['live', 'role-library-meta'], queryFn: fetchLibraryMeta, enabled: ready });
  const tab = LIBRARY_TABS.find((t) => t.id === kind) as LibraryTab;
  const refresh = () => { qc.invalidateQueries({ queryKey: ['live', 'role-library'] }); qc.invalidateQueries({ queryKey: ['live', 'role-library-meta'] }); };

  return (
    <div className="space-y-4">
      <Tabs value={kind} onValueChange={(v) => setKind(v as LibraryKind)}>
        <TabsList className="max-w-full overflow-x-auto" aria-label="Kinds of items">
          {LIBRARY_TABS.map((t) => (
            <TabsTrigger key={t.id} value={t.id} className="shrink-0 whitespace-nowrap">
              {t.label}{meta.data && <span className="ml-1.5 text-support tabular text-text-secondary">{fmtInt(meta.data.counts[t.id])}</span>}
            </TabsTrigger>
          ))}
        </TabsList>
      </Tabs>
      <p className="text-sm text-text-secondary">{tab.description}</p>
      {/* Keyed by the tab, so filters and page start fresh on every tab. */}
      <LibraryList key={kind} tab={tab} meta={meta.data} ready={ready} onChanged={refresh} />
    </div>
  );
}

function LibraryList({ tab, meta, ready, onChanged }: { tab: LibraryTab; meta?: LibraryMeta; ready: boolean; onChanged: () => void }) {
  const kind = tab.id;
  const hasRole = kind === 'jobrole' || kind === 'task';
  const hasStatus = kind === 'jobrole' || kind === 'skill';
  const [typed, setTyped] = React.useState('');
  const [f, setF] = React.useState({ search: '', category: ALL, sub: ALL, department: ALL, role: ALL, status: ALL, sort: tab.sorts[0][0], direction: 'asc', page: 1, per: 10 });
  const patch = (p: Partial<typeof f>) => setF((s) => ({ ...s, page: 1, ...p }));
  React.useEffect(() => { const t = setTimeout(() => setF((s) => (s.search === typed ? s : { ...s, search: typed, page: 1 })), 400); return () => clearTimeout(t); }, [typed]);

  const pick = (v: string) => (v === ALL ? undefined : v);
  const params = {
    search: f.search.trim() || undefined, category: pick(f.category), sub_category: pick(f.sub), department: pick(f.department),
    jobrole_id: pick(f.role), status: pick(f.status), sort: f.sort, direction: f.direction,
  };
  const list = useQuery({ queryKey: ['live', 'role-library', kind, params, f.page, f.per], queryFn: () => fetchLibrary(kind, { ...params, page: f.page, per_page: f.per }), enabled: ready, placeholderData: (p) => p });
  const rows = list.data?.data ?? [];
  const info = list.data?.meta;
  const categories = meta?.categories[kind] ?? {};
  const names = kind === 'thinking' ? (tab.fields.find((x) => x.key === 'category')?.options ?? []) : Object.keys(categories).sort();
  const subs = f.category === ALL ? [] : [...(categories[f.category] ?? [])].sort();
  const columns = tab.fields.filter((x) => x.column);
  const filtered = Boolean(f.search) || [f.category, f.sub, f.department, f.role, f.status].some((v) => v !== ALL);

  const [editing, setEditing] = React.useState<LibraryRow | 'new' | null>(null);
  const [viewing, setViewing] = React.useState<LibraryRow | null>(null);
  const [removing, setRemoving] = React.useState<LibraryRow | null>(null);
  const [renaming, setRenaming] = React.useState(false);

  const remove = async (row: LibraryRow) => {
    try { const res = await deleteLibraryRow(kind, row.id); toast.success('Deleted', res.message); onChanged(); } catch (err) { toast.error('Not deleted', (err as Error).message); }
  };
  const exportAll = async () => {
    try {
      const all = await exportLibrary(kind, params);
      const fields = tab.fields.filter((x) => x.type !== 'roleDepartment');
      downloadCsv(`${kind}-library.csv`, fields.map((x) => x.label), all.map((r) => fields.map((x) => text(r[x.type === 'role' ? 'jobrole' : x.key]))));
      toast.success('Exported', `${all.length} rows`);
    } catch (err) { toast.error('Not exported', (err as Error).message); }
  };

  return (
    <>
      <Card className="space-y-3 p-4">
        <div className="flex flex-wrap justify-end gap-2">
          {kind !== 'thinking' && <Button variant="outline" disabled={!names.length} onClick={() => setRenaming(true)}><Tags className="size-3.5" />Categories</Button>}
          <Button variant="outline" onClick={exportAll}><Download className="size-3.5" />Export</Button>
          <Button onClick={() => setEditing('new')}><Plus className="size-3.5" />Add {tab.singular}</Button>
        </div>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <Field label="Search">{(a) => <Input {...a} leading={<Search aria-hidden />} value={typed} onChange={(e) => setTyped(e.target.value)} placeholder="Search…" />}</Field>
          <Field label={kind === 'thinking' ? 'Type' : 'Category'}>{(a) => <Select {...a} value={f.category} onValueChange={(v) => patch({ category: v, sub: ALL })} options={options(names, kind === 'thinking' ? 'All types' : 'All categories')} />}</Field>
          {!hasRole && kind !== 'thinking' && <Field label="Sub category">{(a) => <Select {...a} disabled={!subs.length} value={f.sub} onValueChange={(v) => patch({ sub: v })} options={options(subs, 'All sub categories')} />}</Field>}
          {hasRole && <Field label="Department">{(a) => <Select {...a} value={f.department} onValueChange={(v) => patch({ department: v, role: ALL })} options={options(meta?.departments ?? [], 'All departments')} />}</Field>}
          {kind === 'task' && <Field label="Job role">{(a) => <Select {...a} value={f.role} onValueChange={(v) => patch({ role: v })} options={[{ value: ALL, label: 'All job roles' }, ...(meta?.roles ?? []).filter((r) => f.department === ALL || r.department === f.department).map((r) => ({ value: String(r.id), label: r.name }))]} />}</Field>}
          {hasStatus && <Field label="Status">{(a) => <Select {...a} value={f.status} onValueChange={(v) => patch({ status: v })} options={options(['Active', 'Inactive'], 'All statuses')} />}</Field>}
          <Field label="Sort by">{(a) => <Select {...a} value={`${f.sort}:${f.direction}`} onValueChange={(v) => { const [sort, direction] = v.split(':'); patch({ sort, direction }); }}
            options={tab.sorts.flatMap(([v, label]) => [{ value: `${v}:asc`, label: `${label} (A-Z / oldest)` }, { value: `${v}:desc`, label: `${label} (Z-A / newest)` }])} />}</Field>
        </div>
      </Card>

      <Card className="overflow-hidden">
        {!ready || list.isLoading ? (
          <div className="space-y-2 p-4">{Array.from({ length: 5 }).map((_, i) => <Skeleton key={i} className="h-12 w-full" />)}</div>
        ) : list.isError ? (
          <ErrorState description={(list.error as Error).message} onRetry={() => list.refetch()} />
        ) : rows.length === 0 ? (
          <EmptyState title="Nothing here" description={filtered ? 'No entry matches these filters.' : `Add the first ${tab.singular}.`} />
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[52rem] text-left text-sm">
                <thead className="border-b border-border bg-background text-support font-semibold text-text-secondary">
                  <tr>{columns.map((c) => <th key={c.key} className="px-4 py-2.5">{c.label}</th>)}<th className="px-4 py-2.5 text-right">Actions</th></tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {rows.map((row) => (
                    <tr key={row.id} className="hover:bg-background/60">
                      {columns.map((c, i) => (
                        <td key={c.key} className="max-w-[18rem] px-4 py-2.5 align-top">
                          {i === 0 ? <button type="button" className="line-clamp-2 text-left font-medium text-navy hover:underline" onClick={() => setViewing(row)}>{cell(row, c)}</button>
                            : <span className="line-clamp-2 break-words">{cell(row, c)}</span>}
                        </td>
                      ))}
                      <td className="px-4 py-2.5 text-right align-top">
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild><Button variant="ghost" size="icon-sm" aria-label={`Actions for ${text(row[tab.titleKey])}`}><MoreHorizontal /></Button></DropdownMenuTrigger>
                          <DropdownMenuContent>
                            <DropdownMenuItem onSelect={() => setViewing(row)}><Eye />View</DropdownMenuItem>
                            <DropdownMenuItem onSelect={() => setEditing(row)}><Pencil />Edit</DropdownMenuItem>
                            <DropdownMenuSeparator />
                            <DropdownMenuItem destructive onSelect={() => setRemoving(row)}><Trash2 />Delete</DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {info && (
              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border p-3">
                <span className="text-support text-text-secondary">{fmtInt(info.total)} entries · page {info.page} of {info.last_page}</span>
                <div className="flex items-center gap-2">
                  <Select aria-label="Rows per page" className="w-32" value={String(f.per)} onValueChange={(v) => patch({ per: Number(v) })} options={[10, 25, 50].map((n) => ({ value: String(n), label: `${n} / page` }))} />
                  <Button size="sm" variant="outline" disabled={f.page <= 1} onClick={() => setF((s) => ({ ...s, page: s.page - 1 }))}><ChevronLeft className="size-3.5" />Previous</Button>
                  <Button size="sm" variant="outline" disabled={f.page >= info.last_page} onClick={() => setF((s) => ({ ...s, page: s.page + 1 }))}>Next<ChevronRight className="size-3.5" /></Button>
                </div>
              </div>
            )}
          </>
        )}
      </Card>

      {editing !== null && <EntryDialog tab={tab} meta={meta} row={editing === 'new' ? null : editing} onClose={() => setEditing(null)} onSaved={onChanged} />}
      {viewing && (
        <Dialog open onOpenChange={(o) => !o && setViewing(null)}>
          <DialogContent size="lg" title={text(viewing[tab.titleKey])}>
            <dl className="grid gap-3 text-sm sm:grid-cols-2">
              {tab.fields.filter((x) => x.type !== 'roleDepartment' || viewing.department).map((x) => (
                <div key={x.key}><dt className="text-support text-text-secondary">{x.label}</dt><dd className="whitespace-pre-wrap break-words text-navy">{cell(viewing, x)}</dd></div>
              ))}
            </dl>
          </DialogContent>
        </Dialog>
      )}
      {renaming && <CategoryDialog kind={kind} categories={categories} onClose={() => setRenaming(false)} onSaved={onChanged} />}
      <ConfirmDialog
        open={!!removing} onOpenChange={(o) => !o && setRemoving(null)} destructive title={`Delete ${tab.singular}?`} confirmLabel="Delete"
        description={removing ? `"${text(removing[tab.titleKey])}" will be removed.${kind === 'jobrole' ? ' Its HRMS designation is removed too.' : ''}` : ''}
        onConfirm={() => { const row = removing; setRemoving(null); if (row) remove(row); }}
      />
    </>
  );
}

function EntryDialog({ tab, meta, row, onClose, onSaved }: { tab: LibraryTab; meta?: LibraryMeta; row: LibraryRow | null; onClose: () => void; onSaved: () => void }) {
  const listId = React.useId();
  const [values, setValues] = React.useState<Record<string, string>>(() => ({
    ...(tab.fields.some((x) => x.key === 'status') ? { status: 'Active' } : {}),
    ...Object.fromEntries(tab.fields.map((x) => [x.key, text(row?.[x.key])]).filter(([, v]) => row && v !== undefined)),
  }));
  const [more, setMore] = React.useState(() => Boolean(row && tab.fields.some((x) => x.more && text(row[x.key]))));
  const [error, setError] = React.useState('');
  const [saving, setSaving] = React.useState(false);
  const set = (key: string, value: string) => setValues((v) => ({ ...v, [key]: value, ...(key === 'department' && tab.id === 'task' ? { jobrole_id: '' } : {}) }));

  const suggestions = (field: LibraryField): string[] => {
    const categories = meta?.categories[tab.id] ?? {};
    if (field.suggest === 'category') return Object.keys(categories);
    if (field.suggest === 'sub_category') return categories[values.category ?? ''] ?? [];
    return field.suggest ? meta?.[field.suggest] ?? [] : [];
  };
  const roles = (meta?.roles ?? []).filter((r) => !values.department || r.department === values.department);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const missing = tab.fields.find((x) => x.required && !values[x.key]?.trim());
    if (missing) return setError(`${missing.label} is required.`);
    setSaving(true); setError('');
    try {
      const body = Object.fromEntries(tab.fields.filter((x) => x.type !== 'roleDepartment').map((x) => [x.key, values[x.key] ?? '']));
      const res = await saveLibraryRow(tab.id, row?.id ?? null, body);
      toast.success('Saved', res.message); onSaved(); onClose();
    } catch (err) { setError((err as Error).message); } finally { setSaving(false); }
  };

  const control = (field: LibraryField) => (
    <Field key={field.key} label={field.label} required={field.required} helper={field.help} className={field.type === 'textarea' ? 'sm:col-span-2' : undefined}>
      {(a) => {
        const value = values[field.key] ?? '';
        if (field.type === 'textarea') return <Textarea {...a} value={value} onChange={(e) => set(field.key, e.target.value)} placeholder={field.placeholder} />;
        if (field.type === 'select' || field.type === 'role' || field.type === 'roleDepartment') {
          const choices = field.type === 'role' ? roles.map((r) => ({ value: String(r.id), label: r.name }))
            : (field.type === 'roleDepartment' ? meta?.departments ?? [] : field.options ?? []).map((v) => ({ value: v, label: v }));
          return <Select {...a} value={value || NONE} onValueChange={(v) => set(field.key, v === NONE ? '' : v)} options={[{ value: NONE, label: field.type === 'roleDepartment' ? 'All departments' : 'Not set' }, ...choices]} />;
        }
        const list = field.type === 'suggest' ? `${listId}-${field.key}` : undefined;
        return (
          <>
            <Input {...a} list={list} value={value} onChange={(e) => set(field.key, e.target.value)} placeholder={field.placeholder} inputMode={field.key === 'sequence_order' ? 'numeric' : undefined} />
            {list && <datalist id={list}>{suggestions(field).map((v) => <option key={v} value={v} />)}</datalist>}
          </>
        );
      }}
    </Field>
  );
  const extra = tab.fields.filter((x) => x.more);

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent size="lg" title={`${row ? 'Edit' : 'Add'} ${tab.singular}`} description={tab.id === 'jobrole' ? 'A job role is saved as an HRMS designation as well.' : undefined}>
        <form onSubmit={submit} className="space-y-4" noValidate>
          <div className="grid gap-3 sm:grid-cols-2">{tab.fields.filter((x) => !x.more).map(control)}</div>
          {extra.length > 0 && (
            <>
              <button type="button" className="inline-flex items-center gap-1 text-sm font-medium text-primary" aria-expanded={more} onClick={() => setMore((v) => !v)}>
                More details<ChevronDown className={cn('size-4 transition-transform', more && 'rotate-180')} />
              </button>
              {more && <div className="grid gap-3 sm:grid-cols-2">{extra.map(control)}</div>}
            </>
          )}
          {error && <p role="alert" className="text-sm text-danger-fg">{error}</p>}
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={onClose}>Cancel</Button>
            <Button type="submit" loading={saving}>Save</Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

/** Rename or remove a category (or sub category) on every entry that uses it. */
function CategoryDialog({ kind, categories, onClose, onSaved }: { kind: LibraryKind; categories: Record<string, string[]>; onClose: () => void; onSaved: () => void }) {
  const [category, setCategory] = React.useState(NONE);
  const [sub, setSub] = React.useState(ALL);
  const [name, setName] = React.useState('');
  const [saving, setSaving] = React.useState(false);
  const subs = [...(categories[category] ?? [])].sort();

  const save = async (next: string) => {
    setSaving(true);
    try {
      const res = await renameCategory(kind, { category, sub_category: sub === ALL ? undefined : sub, name: next });
      toast.success('Categories updated', res.message); onSaved(); onClose();
    } catch (err) { toast.error('Not changed', (err as Error).message); } finally { setSaving(false); }
  };

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent title="Categories" description="Rename or remove a category. The entries themselves are kept. A new category is added by typing it on an entry.">
        <div className="space-y-3">
          <Field label="Category">{(a) => <Select {...a} value={category} onValueChange={(v) => { setCategory(v); setSub(ALL); }} options={[{ value: NONE, label: 'Choose…' }, ...Object.keys(categories).sort().map((v) => ({ value: v, label: v }))]} />}</Field>
          {subs.length > 0 && <Field label="Sub category">{(a) => <Select {...a} value={sub} onValueChange={setSub} options={options(subs, 'The category itself')} />}</Field>}
          <Field label="New name">{(a) => <Input {...a} value={name} onChange={(e) => setName(e.target.value)} />}</Field>
          <div className="flex justify-between gap-2">
            <Button variant="outline" disabled={category === NONE || saving} onClick={() => save('')}><Trash2 className="size-3.5" />Remove</Button>
            <Button disabled={category === NONE || !name.trim()} loading={saving} onClick={() => save(name.trim())}>Rename</Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
