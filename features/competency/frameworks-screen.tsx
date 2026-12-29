'use client';
import * as React from 'react';
import Link from 'next/link';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ChevronDown, ChevronRight, Copy, Download, Pencil, Plus, Send, Trash2, Users } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { ConfirmDialog, Dialog, DialogContent } from '@/components/ui/dialog';
import { Field } from '@/components/ui/field';
import { Input, Textarea } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { EmptyState, ErrorState } from '@/components/ui/states';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useLive } from '@/hooks/use-live';
import { useMenu } from '@/hooks/use-menu';
import { fmtDate } from '@/lib/mock/gen';
import {
  adoptFramework, cloneFramework, deleteFramework, fetchFrameworkOptions, fetchFrameworks, fetchRequirementGrid, fetchRequirements,
  saveFramework, saveFrameworkDefaults, saveLevel, saveRequirements,
  type Framework, type FrameworkOptions, type Level, type Requirement,
} from '@/services/competency';
import { sendForApproval } from '@/services/competency-audit';
import { toast } from '@/stores/toast-store';
import { cn } from '@/lib/utils';
import { kindLabel } from './competency-dialog';
import { downloadCsv } from './csv';

const NONE = 'none';
const STATUS_LABEL = { draft: 'Draft', active: 'Active (published)', archived: 'Archived' } as const;
const statusBadge = (s: Framework['status']) => <Badge variant={s === 'active' ? 'success' : s === 'draft' ? 'warning' : 'neutral'}>{STATUS_LABEL[s]}</Badge>;
const levelOptions = (levels: Level[]) => levels.map((l) => ({ value: String(l.level), label: `${l.level} · ${l.name}` }));
type Run = (title: string, action: () => Promise<{ message: string }>) => Promise<boolean>;

/** People & Competency > Capability Intelligence > Frameworks & Requirements. */
export function FrameworksScreen() {
  const qc = useQueryClient();
  const { ready } = useLive();
  const list = useQuery({ queryKey: ['live', 'competency-frameworks'], queryFn: fetchFrameworks, enabled: ready });
  const options = useQuery({ queryKey: ['live', 'framework-options'], queryFn: fetchFrameworkOptions, enabled: ready });
  const [editing, setEditing] = React.useState<Framework | 'new' | null>(null);

  const run: Run = async (title, action) => {
    try {
      const res = await action();
      toast.success(title, res.message);
      // Frameworks, roles and level names feed each other and the library.
      qc.invalidateQueries({ predicate: (q) => /^(competency|framework)/.test(String(q.queryKey[1])) });
      return true;
    } catch (err) {
      toast.error('Not done', (err as Error).message);
      return false;
    }
  };

  if (list.isError) return <ErrorState description={(list.error as Error).message} onRetry={() => list.refetch()} />;
  if (!ready || !list.data || !options.data) return <div className="space-y-3"><Skeleton className="h-24 w-full" /><Skeleton className="h-64 w-full" /></div>;
  const { data: frameworks, meta } = list.data;
  const stats: [string, React.ReactNode][] = [
    ['Latest published framework', meta.latest_published ?? 'No published framework'],
    ['Total competencies', meta.total_competencies],
    ['Job roles mapped', `${meta.roles_mapped} / ${meta.total_roles}`],
    ['Mapping coverage', `${meta.coverage_percent}%`],
    ['Last updated', meta.last_updated ? fmtDate(meta.last_updated) : '-'],
  ];

  return (
    <div className="space-y-4">
      <div className="flex justify-end"><Button onClick={() => setEditing('new')}><Plus className="size-3.5" />Create framework</Button></div>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        {stats.map(([label, value]) => <Card key={label} className="p-4"><p className="text-support text-text-secondary">{label}</p><p className="mt-1 break-words text-card-title text-navy">{value}</p></Card>)}
      </div>
      <Tabs defaultValue="frameworks">
        <TabsList>
          <TabsTrigger value="frameworks">Frameworks</TabsTrigger>
          <TabsTrigger value="role">By job role</TabsTrigger>
          <TabsTrigger value="grid">All roles grid</TabsTrigger>
          <TabsTrigger value="levels">Levels</TabsTrigger>
        </TabsList>
        <TabsContent value="frameworks"><Structure frameworks={frameworks} unfiled={meta.unfiled} orphans={meta.orphan_targets} options={options.data} run={run} onEdit={setEditing} /></TabsContent>
        <TabsContent value="role"><ByRole options={options.data} run={run} /></TabsContent>
        <TabsContent value="grid"><Grid levels={options.data.levels} /></TabsContent>
        <TabsContent value="levels"><Levels levels={options.data.levels} run={run} /></TabsContent>
      </Tabs>
      {editing !== null && <FrameworkDialog framework={editing === 'new' ? null : editing} roles={options.data.roles} run={run} onClose={() => setEditing(null)} />}
    </div>
  );
}

function Structure({ frameworks, unfiled, orphans, options, run, onEdit }: {
  frameworks: Framework[]; unfiled: number; orphans: number; options: FrameworkOptions; run: Run; onEdit: (f: Framework | 'new') => void;
}) {
  const [search, setSearch] = React.useState('');
  const [picked, setPicked] = React.useState<number | null>(null);
  const [open, setOpen] = React.useState<number | null>(null);
  const [removing, setRemoving] = React.useState<Framework | null>(null);
  const [role, setRole] = React.useState(NONE);
  const needle = search.trim().toLowerCase();
  const shown = frameworks.filter((f) => !needle || f.name.toLowerCase().includes(needle) || f.competencies.some((c) => c.name.toLowerCase().includes(needle)));
  const current = shown.find((f) => f.id === picked) ?? shown[0];
  const names = Object.fromEntries(options.levels.map((l) => [l.level, l.name]));

  return (
    <div className="grid gap-4 lg:grid-cols-[20rem_1fr]">
      <Card className="space-y-3 p-4">
        <Input aria-label="Search frameworks or competencies" placeholder="Search frameworks or competencies…" value={search} onChange={(e) => setSearch(e.target.value)} />
        <ul className="max-h-[26rem] space-y-1 overflow-y-auto">
          {shown.length === 0 && <li className="p-2 text-sm text-text-secondary">No frameworks found.</li>}
          {shown.map((f) => (
            <li key={f.id}>
              <button type="button" aria-pressed={current?.id === f.id} onClick={() => setPicked(f.id)} className={cn('flex w-full items-center justify-between gap-2 rounded-lg px-3 py-2 text-left text-sm', current?.id === f.id ? 'bg-primary/10 text-navy' : 'text-text-secondary hover:bg-background')}>
                <span className="truncate font-medium">{f.name}</span><span className="text-support tabular">{f.competencies.length}</span>
              </button>
            </li>
          ))}
        </ul>
        <Button variant="outline" className="w-full" onClick={() => onEdit('new')}><Plus className="size-3.5" />Add framework</Button>
      </Card>

      <Card className="space-y-4 p-4">
        {unfiled > 0 && <p className="rounded-lg bg-background px-3 py-2 text-support text-text-secondary">{unfiled} competencies are filed under no framework. Open each in the Competency Library and pick its framework.</p>}
        {orphans > 0 && <p className="rounded-lg bg-warning/10 px-3 py-2 text-support text-warning-fg">{orphans} default levels point at a framework their competency is not filed under. They are not applied.</p>}
        {!current ? <EmptyState title="No framework yet" description="Create a framework, then file competencies under it in the Competency Library." /> : (
          <>
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h3 className="flex flex-wrap items-center gap-2 text-card-title text-navy">{current.name}{statusBadge(current.status)}<span className="text-support font-medium text-text-secondary">{current.version}</span></h3>
                <p className="text-support text-text-secondary">{current.jobrole ? `Job role: ${current.jobrole}. ` : ''}{current.description}</p>
              </div>
              <div className="flex gap-1">
                <Button size="sm" variant="outline" onClick={() => onEdit(current)}><Pencil className="size-3.5" />Edit</Button>
                <Button size="sm" variant="outline" onClick={() => run('Cloned', () => cloneFramework(current.id))}><Copy className="size-3.5" />Clone</Button>
                {current.status === 'draft' && <Button size="sm" variant="outline" onClick={() => run('Sent for approval', () => sendForApproval('framework', current.id))}><Send className="size-3.5" />Send for approval</Button>}
                <Button size="sm" variant="ghost" aria-label={`Delete ${current.name}`} onClick={() => setRemoving(current)}><Trash2 className="size-3.5 text-danger-fg" /></Button>
              </div>
            </div>

            {current.competencies.length === 0 && <p className="text-sm text-text-secondary">No competencies filed under this framework yet.</p>}
            <ul className="space-y-2">
              {current.competencies.map((c) => (
                <li key={c.id} className="rounded-card border border-border">
                  <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2">
                    <button type="button" aria-expanded={open === c.id} onClick={() => setOpen(open === c.id ? null : c.id)} className="flex min-w-0 items-center gap-2 text-left text-sm font-medium text-navy">
                      {open === c.id ? <ChevronDown className="size-4" /> : <ChevronRight className="size-4" />}<span className="truncate">{c.name}</span>
                      <span className="text-support font-normal text-text-secondary">{c.items.length} item{c.items.length === 1 ? '' : 's'}</span>
                    </button>
                    <Select aria-label={`Default level for ${c.name}`} className="w-60" value={c.target ? String(c.target) : NONE}
                      onValueChange={(v) => run('Saved', () => saveFrameworkDefaults(current.id, [{ competency_id: c.id, required_proficiency: v === NONE ? null : Number(v) }]))}
                      options={[{ value: NONE, label: 'No default level' }, ...options.levels.map((l) => ({ value: String(l.level), label: `Level ${l.level} · ${names[l.level]}` }))]} />
                  </div>
                  {open === c.id && (
                    <ul className="border-t border-border px-4 py-2 text-sm">
                      {c.items.length === 0 ? <li className="text-text-secondary">No items yet, so this competency cannot be rated.</li>
                        : c.items.map((i, n) => <li key={n} className="flex justify-between gap-3 py-0.5"><span>{kindLabel(i.kasba_type)}: {i.title}</span><span className="text-text-secondary">w{i.weight}</span></li>)}
                    </ul>
                  )}
                </li>
              ))}
            </ul>

            <div className="flex flex-wrap items-center gap-2 border-t border-border pt-4">
              {current.status === 'active' ? (
                <>
                  <Select aria-label="Job role to use this framework for" className="w-60" value={role} onValueChange={setRole} options={[{ value: NONE, label: 'Choose a job role' }, ...options.roles.map((r) => ({ value: String(r.id), label: r.name }))]} />
                  <Button variant="outline" disabled={role === NONE} onClick={() => run('Added', () => adoptFramework(current.id, Number(role)))}><Users className="size-3.5" />Use for a role</Button>
                </>
              ) : <p className="text-support text-text-secondary">Only an active (published) framework can be used for a role.</p>}
              <Button asChild variant="ghost" className="ml-auto"><LibraryLink /></Button>
            </div>
          </>
        )}
      </Card>
      <ConfirmDialog open={!!removing} onOpenChange={(o) => !o && setRemoving(null)} destructive title="Delete framework?" confirmLabel="Delete"
        description={removing ? `"${removing.name}" will be deleted. Its competencies stay in the library without a framework.` : ''}
        onConfirm={() => { const f = removing; setRemoving(null); if (f) run('Deleted', () => deleteFramework(f.id)); }} />
    </div>
  );
}

/** The Competency Library is the menu page beside this one; it is opened by its own menu id. */
const LibraryLink = React.forwardRef<HTMLAnchorElement, React.AnchorHTMLAttributes<HTMLAnchorElement>>((props, ref) => {
  const { items } = useMenu();
  const href = items.find((i) => i.legacy === 'competency_library.index')?.href;
  return href ? <Link ref={ref} {...props} href={href}>Create or edit competencies</Link> : null;
});
LibraryLink.displayName = 'LibraryLink';

function FrameworkDialog({ framework, roles, run, onClose }: { framework: Framework | null; roles: FrameworkOptions['roles']; run: Run; onClose: () => void }) {
  const [f, setF] = React.useState({
    name: framework?.name ?? '', version: framework?.version ?? 'v1.0', status: framework?.status ?? 'draft',
    jobrole_id: framework?.jobrole_id ? String(framework.jobrole_id) : NONE, description: framework?.description ?? '',
  });
  const [saving, setSaving] = React.useState(false);
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    const ok = await run('Saved', () => saveFramework(framework?.id ?? null, { ...f, jobrole_id: f.jobrole_id === NONE ? null : Number(f.jobrole_id) }));
    setSaving(false);
    if (ok) onClose();
  };
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent title={framework ? 'Edit framework' : 'Create framework'}>
        <form onSubmit={submit} noValidate className="space-y-4">
          <Field label="Name" required>{(a) => <Input {...a} value={f.name} maxLength={191} onChange={(e) => setF({ ...f, name: e.target.value })} />}</Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Version">{(a) => <Input {...a} value={f.version} maxLength={30} placeholder="v1.0" onChange={(e) => setF({ ...f, version: e.target.value })} />}</Field>
            <Field label="Status">{(a) => <Select {...a} value={f.status} onValueChange={(v) => setF({ ...f, status: v as Framework['status'] })} options={Object.entries(STATUS_LABEL).map(([value, label]) => ({ value, label }))} />}</Field>
          </div>
          <Field label="Job role (optional)" helper="Job roles are the designations of your institute.">
            {(a) => <Select {...a} value={f.jobrole_id} onValueChange={(v) => setF({ ...f, jobrole_id: v })} options={[{ value: NONE, label: 'Not role-specific' }, ...roles.map((r) => ({ value: String(r.id), label: r.name }))]} />}
          </Field>
          <Field label="Description">{(a) => <Textarea {...a} value={f.description} placeholder="What this framework covers…" onChange={(e) => setF({ ...f, description: e.target.value })} />}</Field>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={onClose}>Cancel</Button>
            <Button type="submit" loading={saving} disabled={!f.name.trim()}>{framework ? 'Save' : 'Create'}</Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function ByRole({ options, run }: { options: FrameworkOptions; run: Run }) {
  const [role, setRole] = React.useState(NONE);
  const rows = useQuery({ queryKey: ['live', 'competency-requirements', role], queryFn: () => fetchRequirements(Number(role)), enabled: role !== NONE, gcTime: 0 });
  return (
    <Card className="space-y-4 p-4">
      <Field label="Job role">{(a) => <Select {...a} className="max-w-sm" value={role} onValueChange={setRole} options={[{ value: NONE, label: 'Select a job role…' }, ...options.roles.map((r) => ({ value: String(r.id), label: r.name }))]} />}</Field>
      {options.roles.length === 0 && <p className="text-sm text-text-secondary">No designations yet. Add them in HRMS first.</p>}
      {role === NONE ? null : rows.isError ? <ErrorState description={(rows.error as Error).message} onRetry={() => rows.refetch()} />
        : !rows.data ? <Skeleton className="h-40 w-full" />
        : <RoleList key={`${role}-${rows.dataUpdatedAt}`} role={Number(role)} saved={rows.data} options={options} run={run} />}
    </Card>
  );
}

function RoleList({ role, saved, options, run }: { role: number; saved: Requirement[]; options: FrameworkOptions; run: Run }) {
  const [rows, setRows] = React.useState(saved);
  const [saving, setSaving] = React.useState(false);
  const free = options.competencies.filter((c) => !rows.some((r) => r.competency_id === c.id));
  const patch = (id: number, p: Partial<Requirement>) => setRows((l) => l.map((r) => (r.competency_id === id ? { ...r, ...p } : r)));
  const dirty = JSON.stringify(rows) !== JSON.stringify(saved);
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <Select aria-label="Add a competency" className="w-72" value={NONE} options={[{ value: NONE, label: free.length ? 'Add a competency…' : 'No competencies left to add' }, ...free.map((c) => ({ value: String(c.id), label: c.name }))]}
          onValueChange={(v) => { const c = free.find((x) => String(x.id) === v); if (c) setRows((l) => [...l, { competency_id: c.id, name: c.name, required_proficiency: 3, is_mandatory: false }]); }} />
        <Button className="ml-auto" loading={saving} disabled={!dirty} onClick={async () => { setSaving(true); await run('Saved', () => saveRequirements(role, rows)); setSaving(false); }}>Save requirements</Button>
      </div>
      {rows.length === 0 ? <p className="text-sm text-text-secondary">This role has no requirements yet.</p> : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[36rem] text-left text-sm">
            <thead className="border-b border-border text-support font-semibold text-text-secondary"><tr><th className="py-2">Competency</th><th className="w-64 py-2">Required level</th><th className="w-28 py-2">Mandatory</th><th className="w-12"><span className="sr-only">Remove</span></th></tr></thead>
            <tbody className="divide-y divide-border">
              {rows.map((r) => (
                <tr key={r.competency_id}>
                  <td className="py-2 font-medium text-navy">{r.name}</td>
                  <td className="py-2"><Select aria-label={`Required level for ${r.name}`} value={String(r.required_proficiency)} onValueChange={(v) => patch(r.competency_id, { required_proficiency: Number(v) })} options={levelOptions(options.levels)} /></td>
                  <td className="py-2"><input type="checkbox" className="size-4 accent-[var(--color-primary)]" aria-label={`Mandatory: ${r.name}`} checked={r.is_mandatory} onChange={(e) => patch(r.competency_id, { is_mandatory: e.target.checked })} /></td>
                  <td className="py-2 text-right"><Button size="icon-sm" variant="ghost" aria-label={`Remove ${r.name}`} onClick={() => setRows((l) => l.filter((x) => x.competency_id !== r.competency_id))}><Trash2 className="size-3.5 text-danger-fg" /></Button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

function Grid({ levels }: { levels: Level[] }) {
  const grid = useQuery({ queryKey: ['live', 'competency-grid'], queryFn: fetchRequirementGrid, gcTime: 0 });
  if (grid.isError) return <ErrorState description={(grid.error as Error).message} onRetry={() => grid.refetch()} />;
  if (!grid.data) return <Skeleton className="h-40 w-full" />;
  const { roles, competencies, cells } = grid.data;
  const exportCsv = () => downloadCsv('role-requirements.csv', ['Competency', ...roles.map((r) => r.name)], competencies.map((c) => [c.name, ...roles.map((r) => String(cells[`${c.id}:${r.id}`] ?? ''))]));
  return (
    <Card className="space-y-3 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-support text-text-secondary">{competencies.length} competencies × {roles.length} roles. {levels.map((l) => `${l.level} = ${l.name}`).join(', ')}</p>
        <Button variant="outline" disabled={competencies.length === 0} onClick={exportCsv}><Download className="size-3.5" />Export</Button>
      </div>
      {competencies.length === 0 ? <EmptyState title="No requirements yet" description="Set what a job role needs under By job role." /> : (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm tabular">
            <thead className="border-b border-border text-support font-semibold text-text-secondary"><tr><th className="sticky left-0 min-w-60 bg-surface py-2 pr-3">Competency</th>{roles.map((r) => <th key={r.id} className="min-w-28 px-2 py-2">{r.name}</th>)}</tr></thead>
            <tbody className="divide-y divide-border">
              {competencies.map((c) => <tr key={c.id}><th scope="row" className="sticky left-0 bg-surface py-2 pr-3 font-medium text-navy">{c.name}</th>{roles.map((r) => <td key={r.id} className="px-2 py-2">{cells[`${c.id}:${r.id}`] ?? '-'}</td>)}</tr>)}
            </tbody>
          </table>
        </div>
      )}
    </Card>
  );
}

function Levels({ levels, run }: { levels: Level[]; run: Run }) {
  const [editing, setEditing] = React.useState<Level | null>(null);
  const [form, setForm] = React.useState({ name: '', description: '' });
  return (
    <Card className="p-4">
      <p className="text-support text-text-secondary">There are five levels. Their names and descriptions can be changed.</p>
      <ul className="mt-2 divide-y divide-border">
        {levels.map((l) => (
          <li key={l.level} className="flex items-center justify-between gap-3 py-3">
            <div><p className="text-sm font-medium text-navy">Level {l.level} · {l.name}</p><p className="text-support text-text-secondary">{l.description}</p></div>
            <Button size="sm" variant="ghost" aria-label={`Edit level ${l.level}`} onClick={() => { setEditing(l); setForm({ name: l.name, description: l.description ?? '' }); }}><Pencil className="size-3.5" /></Button>
          </li>
        ))}
      </ul>
      <Dialog open={!!editing} onOpenChange={(o) => !o && setEditing(null)}>
        <DialogContent title={`Edit level ${editing?.level ?? ''}`}>
          <form className="space-y-4" onSubmit={async (e) => { e.preventDefault(); if (editing && await run('Saved', () => saveLevel(editing.level, form))) setEditing(null); }}>
            <Field label="Level name" required>{(a) => <Input {...a} value={form.name} maxLength={191} onChange={(e) => setForm({ ...form, name: e.target.value })} />}</Field>
            <Field label="Description">{(a) => <Textarea {...a} value={form.description} placeholder="What this level means…" onChange={(e) => setForm({ ...form, description: e.target.value })} />}</Field>
            <div className="flex justify-end gap-2"><Button type="button" variant="outline" onClick={() => setEditing(null)}>Cancel</Button><Button type="submit" disabled={!form.name.trim()}>Save</Button></div>
          </form>
        </DialogContent>
      </Dialog>
    </Card>
  );
}
