'use client';
import * as React from 'react';
import { keepPreviousData, useQuery, useQueryClient } from '@tanstack/react-query';
import { Check, Eye, Pencil, Plus, Search, Trash2, Undo2, X, ArrowDown, ArrowUp } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { ConfirmDialog, Dialog, DialogContent } from '@/components/ui/dialog';
import { Field } from '@/components/ui/field';
import { Input, Textarea } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { EmptyState, ErrorState } from '@/components/ui/states';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useLive } from '@/hooks/use-live';
import { fmtDate } from '@/lib/mock/gen';
import {
  decidePlan, deleteAction, deleteCareerPath, deletePlan, fetchCareerPaths, fetchExplorer, fetchPlan, fetchPlanOptions, fetchPlans, saveAction, saveCareerPath, savePlan,
  type CareerPath, type Plan, type PlanAction, type PlanDetail, type PlanOptions,
} from '@/services/development';
import { toast } from '@/stores/toast-store';
import { Loading, Table, Td } from './shared';

const NONE = 'none';
const STATUS: Record<string, { label: string; variant: 'success' | 'warning' | 'danger' | 'neutral' }> = {
  active: { label: 'In progress', variant: 'neutral' }, completed: { label: 'Completed', variant: 'success' }, overdue: { label: 'Overdue', variant: 'danger' }, on_hold: { label: 'On hold', variant: 'warning' },
  draft: { label: 'Draft', variant: 'neutral' }, archived: { label: 'Archived', variant: 'warning' }, pending: { label: 'Pending', variant: 'neutral' },
  in_progress: { label: 'In progress', variant: 'warning' }, blocked: { label: 'Blocked', variant: 'danger' },
};
const PATH_STATUS: Record<string, string> = { draft: 'Draft', active: 'Active', archived: 'Archived' };
const APPROVAL: Record<string, string> = { pending: 'Waiting for approval', approved: 'Approved', rejected: 'Sent back' };
const TYPES = [['milestone', 'Milestone'], ['training', 'Training'], ['mentoring', 'Mentoring'], ['project', 'Project'], ['reading', 'Reading'], ['other', 'Other']];
const ACTION_STATUS = [['pending', 'Pending'], ['in_progress', 'In progress'], ['completed', 'Completed'], ['blocked', 'Blocked']];
const opts = (rows: string[][]) => rows.map(([value, label]) => ({ value, label }));
const picks = (rows: { id: number; name: string }[] | undefined, none: string) => [{ value: NONE, label: none }, ...(rows ?? []).map((r) => ({ value: String(r.id), label: r.name }))];
const pick = (v: string) => (v === NONE ? null : Number(v));
const Chip = ({ status, label }: { status: string; label?: string }) => <Badge variant={STATUS[status]?.variant ?? 'neutral'}>{label ?? STATUS[status]?.label ?? status}</Badge>;
const Bar = ({ value }: { value: number }) => (
  <div className="flex items-center gap-2"><div className="h-2 w-24 rounded-full bg-background"><div className="h-2 rounded-full bg-primary" style={{ width: `${value}%` }} /></div><span className="text-support tabular text-text-secondary">{value}%</span></div>
);

/** Runs a change, shows its message and reloads the screen's lists. */
function useRun() {
  const qc = useQueryClient();
  const [busy, setBusy] = React.useState(false);
  const run = async (action: () => Promise<{ message: string }>, done?: () => void) => {
    setBusy(true);
    try {
      toast.success((await action()).message);
      done?.();
      ['plans', 'plan', 'plan-options', 'career-paths', 'career-explorer'].forEach((k) => qc.invalidateQueries({ queryKey: ['live', k] }));
    } catch (e) { toast.error((e as Error).message); } finally { setBusy(false); }
  };
  return { run, busy };
}

/** People & Competency > Capability Intelligence > Development & Career Paths. */
export function DevelopmentScreen() {
  const { ready } = useLive();
  const [tab, setTab] = React.useState('plans');
  const options = useQuery({ queryKey: ['live', 'plan-options'], queryFn: fetchPlanOptions, enabled: ready });

  return (
    <div className="space-y-4">
      <Tabs value={tab} onValueChange={setTab}>
        <TabsList aria-label="Development sections">
          <TabsTrigger value="plans">Development plans</TabsTrigger>
          <TabsTrigger value="paths">Career paths</TabsTrigger>
          <TabsTrigger value="explorer">Career explorer</TabsTrigger>
        </TabsList>
      </Tabs>
      {tab === 'plans' ? <Plans options={options.data} /> : tab === 'paths' ? <Paths options={options.data} /> : <ExplorerView options={options.data} />}
    </div>
  );
}

function Plans({ options }: { options?: PlanOptions }) {
  const { ready } = useLive();
  const [f, setF] = React.useState({ q: '', status: NONE, department_id: NONE });
  const [page, setPage] = React.useState(1);
  const [edit, setEdit] = React.useState<Plan | 'new' | null>(null);
  const [view, setView] = React.useState<number | null>(null);
  const [removing, setRemoving] = React.useState<Plan | null>(null);
  const { run } = useRun();
  const set = (patch: Partial<typeof f>) => { setF((v) => ({ ...v, ...patch })); setPage(1); };
  const params = { q: f.q.trim(), status: f.status === NONE ? undefined : f.status, department_id: f.department_id === NONE ? undefined : f.department_id, page };
  const list = useQuery({ queryKey: ['live', 'plans', params], queryFn: () => fetchPlans(params), enabled: ready, placeholderData: keepPreviousData });
  const meta = list.data?.meta;
  const pages = meta ? Math.max(1, Math.ceil(meta.total / meta.per_page)) : 1;

  return (
    <>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-5">
        {([['All plans', 'total'], ['In progress', 'active'], ['Completed', 'completed'], ['Overdue', 'overdue'], ['Waiting for approval', 'pending_approval']] as const).map(([label, key]) => (
          <Card key={key} className="p-3"><p className="text-support text-text-secondary">{label}</p><p className="text-lg font-semibold tabular text-navy">{meta ? meta.counts[key] : '-'}</p></Card>
        ))}
      </div>
      <Card className="overflow-hidden">
        <div className="flex flex-wrap items-center gap-2 border-b border-border p-3">
          <div className="min-w-52 flex-1"><Input aria-label="Search plans" leading={<Search aria-hidden />} value={f.q} onChange={(e) => set({ q: e.target.value })} placeholder="Search plans…" /></div>
          <Select className="w-48" aria-label="Status" value={f.status} onValueChange={(status) => set({ status })} options={[{ value: NONE, label: 'Status: all' }, ...opts([['active', 'In progress'], ['completed', 'Completed'], ['overdue', 'Overdue'], ['on_hold', 'On hold']])]} />
          <Select className="w-48" aria-label="Department" value={f.department_id} onValueChange={(department_id) => set({ department_id })} options={picks(options?.departments, 'Department: all')} />
          <Button onClick={() => setEdit('new')}><Plus />New plan</Button>
        </div>
        {list.isError ? <ErrorState description={(list.error as Error).message} onRetry={() => list.refetch()} />
          : !list.data ? <Loading />
          : list.data.data.length === 0 ? <EmptyState title="No development plans" description="Create a plan to close a person's competency gaps." />
          : (
            <>
              <Table head={['Plan', 'Employee', 'Status', 'Progress', 'Due date', 'Approver', 'Actions']}>
                {list.data.data.map((p) => (
                  <tr key={p.id}>
                    <Td className="font-medium text-navy">{p.title}</Td>
                    <Td>{p.employee}<span className="block text-support text-text-secondary">{p.jobrole ?? 'No job role'}</span></Td>
                    <Td><Chip status={p.status} />{p.approval_status && <span className="block text-support text-text-secondary">{APPROVAL[p.approval_status]}</span>}</Td>
                    <Td><Bar value={p.progress} /></Td>
                    <Td className="whitespace-nowrap">{p.due_date ? fmtDate(p.due_date) : '-'}</Td>
                    <Td>{p.approver ?? '-'}</Td>
                    <Td className="whitespace-nowrap">
                      <Button variant="ghost" size="icon-sm" aria-label={`Open ${p.title}`} onClick={() => setView(p.id)}><Eye /></Button>
                      <Button variant="ghost" size="icon-sm" aria-label={`Edit ${p.title}`} onClick={() => setEdit(p)}><Pencil /></Button>
                      <Button variant="ghost" size="icon-sm" aria-label={`Delete ${p.title}`} onClick={() => setRemoving(p)}><Trash2 /></Button>
                    </Td>
                  </tr>
                ))}
              </Table>
              <div className="flex items-center justify-between gap-2 border-t border-border p-3 text-sm text-text-secondary">
                <span>{meta?.total} plans · page {page} of {pages}</span>
                <div className="flex gap-2">
                  <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => setPage(page - 1)}>Previous</Button>
                  <Button variant="outline" size="sm" disabled={page >= pages} onClick={() => setPage(page + 1)}>Next</Button>
                </div>
              </div>
            </>
          )}
      </Card>
      {edit && <PlanForm plan={edit === 'new' ? null : edit} options={options} onClose={() => setEdit(null)} />}
      {view !== null && <PlanView id={view} options={options} onClose={() => setView(null)} />}
      <ConfirmDialog open={!!removing} onOpenChange={(o) => !o && setRemoving(null)} title="Delete this plan?" description={removing?.title ?? ''}
        confirmLabel="Delete" destructive onConfirm={() => removing && run(() => deletePlan(removing.id), () => setRemoving(null))} />
    </>
  );
}

function PlanForm({ plan, options, onClose }: { plan: Plan | null; options?: PlanOptions; onClose: () => void }) {
  const { ready } = useLive();
  // The text fields are only in the full record.
  const full = useQuery({ queryKey: ['live', 'plan', plan?.id], queryFn: () => fetchPlan(plan!.id), enabled: ready && !!plan });
  if (plan && !full.data) return <Dialog open onOpenChange={(o) => !o && onClose()}><DialogContent title="Edit plan" description={plan.title}><Loading /></DialogContent></Dialog>;
  return <PlanFields plan={full.data ?? null} options={options} onClose={onClose} />;
}

function PlanFields({ plan, options, onClose }: { plan: PlanDetail | null; options?: PlanOptions; onClose: () => void }) {
  const id = (v: number | null | undefined) => (v ? String(v) : NONE);
  const [v, setV] = React.useState({
    title: plan?.title ?? '', user_id: id(plan?.user_id), approver_id: id(plan?.approver_id), competency_id: id(plan?.competency_id), career_path_id: id(plan?.career_path_id),
    objective: plan?.objective ?? '', focus_areas: plan?.focus_areas ?? '', start_date: plan?.start_date ?? '', due_date: plan?.due_date ?? '',
    status: plan && plan.status !== 'overdue' ? plan.status : 'active', progress: String(plan?.progress ?? 0),
  });
  const { run, busy } = useRun();
  const set = (patch: Partial<typeof v>) => setV((s) => ({ ...s, ...patch }));
  const people = picks(options?.employees, 'Select employee');
  const save = () => run(() => savePlan(plan?.id ?? null, {
    title: v.title.trim(), user_id: pick(v.user_id), approver_id: pick(v.approver_id), competency_id: pick(v.competency_id), career_path_id: pick(v.career_path_id),
    objective: v.objective || null, focus_areas: v.focus_areas || null, start_date: v.start_date || null, due_date: v.due_date || null, status: v.status,
    ...(plan?.actions.length ? {} : { progress: Number(v.progress) || 0 }),
  }), onClose);

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent size="lg" title={plan ? 'Edit plan' : 'New development plan'} description="A plan for one person, with actions to follow.">
        <div className="max-h-[70vh] space-y-3 overflow-y-auto">
          <Field label="Plan title" required>{(p) => <Input {...p} maxLength={191} value={v.title} onChange={(e) => set({ title: e.target.value })} placeholder="e.g. Systems Leadership Development Plan" />}</Field>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Employee" required>{(p) => <Select {...p} value={v.user_id} onValueChange={(user_id) => set({ user_id })} options={people} />}</Field>
            <Field label="Approver">{(p) => <Select {...p} value={v.approver_id} onValueChange={(approver_id) => set({ approver_id })} options={picks(options?.employees, 'Not set')} />}</Field>
            <Field label="Linked career path">{(p) => <Select {...p} value={v.career_path_id} onValueChange={(career_path_id) => set({ career_path_id })} options={picks(options?.career_paths, 'No linked path')} />}</Field>
            <Field label="Competency">{(p) => <Select {...p} value={v.competency_id} onValueChange={(competency_id) => set({ competency_id })} options={picks(options?.competencies, 'Not set')} />}</Field>
            <Field label="Start date">{(p) => <Input {...p} type="date" value={v.start_date} onChange={(e) => set({ start_date: e.target.value })} />}</Field>
            <Field label="Due date">{(p) => <Input {...p} type="date" value={v.due_date} onChange={(e) => set({ due_date: e.target.value })} />}</Field>
            <Field label="Status">{(p) => <Select {...p} value={v.status} onValueChange={(status) => set({ status })} options={opts([['active', 'In progress'], ['completed', 'Completed'], ['on_hold', 'On hold']])} />}</Field>
            <Field label="Progress %" helper={plan?.actions.length ? 'Worked out from the actions.' : undefined}>{(p) => <Input {...p} type="number" min={0} max={100} disabled={!!plan?.actions.length} value={v.progress} onChange={(e) => set({ progress: e.target.value })} />}</Field>
          </div>
          <Field label="Objective">{(p) => <Textarea {...p} rows={3} value={v.objective} onChange={(e) => set({ objective: e.target.value })} placeholder="What should this plan achieve?" />}</Field>
          <Field label="Focus areas">{(p) => <Input {...p} value={v.focus_areas} onChange={(e) => set({ focus_areas: e.target.value })} placeholder="Comma separated, e.g. Strategic Leadership, Communication" />}</Field>
        </div>
        <div className="flex justify-end gap-2 pt-3">
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button loading={busy} disabled={!v.title.trim() || v.user_id === NONE} onClick={save}>Save plan</Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

function PlanView({ id, options, onClose }: { id: number; options?: PlanOptions; onClose: () => void }) {
  const { ready } = useLive();
  const record = useQuery({ queryKey: ['live', 'plan', id], queryFn: () => fetchPlan(id), enabled: ready });
  const [tab, setTab] = React.useState('overview');
  const [action, setAction] = React.useState<PlanAction | 'new' | null>(null);
  const [note, setNote] = React.useState('');
  const { run, busy } = useRun();
  const d = record.data;

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent size="lg" title={d?.title ?? 'Development plan'} description={d ? `${d.employee} · ${d.jobrole ?? 'No job role'}` : 'Loading'}>
        {record.isError ? <ErrorState description={(record.error as Error).message} onRetry={() => record.refetch()} /> : !d ? <Loading /> : (
          <div className="max-h-[70vh] space-y-3 overflow-y-auto">
            <Tabs value={tab} onValueChange={setTab}>
              <TabsList aria-label="Plan sections">
                <TabsTrigger value="overview">Plan overview</TabsTrigger>
                <TabsTrigger value="gaps">Competency gaps</TabsTrigger>
                <TabsTrigger value="actions">Actions ({d.actions.length})</TabsTrigger>
                <TabsTrigger value="history">Notes and history</TabsTrigger>
              </TabsList>
            </Tabs>
            {tab === 'overview' && (
              <div className="space-y-3 text-sm">
                <div className="flex flex-wrap items-center gap-3"><Chip status={d.status} /><Bar value={d.progress} /></div>
                <dl className="grid gap-3 sm:grid-cols-2">
                  {[['Objective', d.objective], ['Focus areas', d.focus_areas], ['Start date', d.start_date && fmtDate(d.start_date)], ['Due date', d.due_date && fmtDate(d.due_date)], ['Approver', d.approver], ['Approval', d.approval_status && APPROVAL[d.approval_status]]].map(([label, value]) => (
                    <div key={label}><dt className="text-support text-text-secondary">{label}</dt><dd className="text-navy">{value || '-'}</dd></div>
                  ))}
                </dl>
                {d.decision_note && <p className="text-navy">Note: {d.decision_note}</p>}
                {d.approval_status === 'pending' && (
                  <div className="space-y-2 rounded-control border border-border p-3">
                    <Field label="Note" helper="Needed when sending the plan back.">{(p) => <Textarea {...p} rows={2} value={note} onChange={(e) => setNote(e.target.value)} />}</Field>
                    <div className="flex gap-2">
                      <Button size="sm" loading={busy} onClick={() => run(() => decidePlan(id, 'approve', note))}><Check />Approve plan</Button>
                      <Button size="sm" variant="outline" disabled={!note.trim()} onClick={() => run(() => decidePlan(id, 'reject', note))}><Undo2 />Send back</Button>
                    </div>
                  </div>
                )}
              </div>
            )}
            {tab === 'gaps' && (d.gaps.length === 0 ? <p className="text-sm text-text-secondary">This person's job role has no competency requirements yet.</p> : (
              <Table head={['Competency', 'Target', 'Current', 'Status']}>
                {d.gaps.map((g) => (
                  <tr key={g.id}>
                    <Td className="font-medium text-navy">{g.name}</Td><Td>{g.required ?? '-'}</Td><Td>{g.level ?? '-'}</Td>
                    <Td>{g.required === null ? <Badge variant="neutral">No target</Badge> : g.level === null ? <Badge variant="neutral">Not assessed</Badge> : g.level >= g.required ? <Badge variant="success">Met</Badge> : <Badge variant="warning">Gap</Badge>}</Td>
                  </tr>
                ))}
              </Table>
            ))}
            {tab === 'actions' && (
              <div className="space-y-2">
                <div className="flex justify-end"><Button size="sm" variant="outline" onClick={() => setAction('new')}><Plus />Add action</Button></div>
                {action && <ActionForm key={action === 'new' ? 'new' : action.id} plan={id} action={action === 'new' ? null : action} competencies={options?.competencies} onClose={() => setAction(null)} />}
                {d.actions.length === 0 ? <p className="text-sm text-text-secondary">No actions yet. Progress follows the actions once there are some.</p> : (
                  <ul className="divide-y divide-border">
                    {d.actions.map((a) => (
                      <li key={a.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                        <div className="min-w-0 text-sm"><p className="font-medium text-navy">{a.title}</p>
                          <p className="text-support text-text-secondary">{TYPES.find(([k]) => k === a.action_type)?.[1]}{a.due_date && ` · due ${fmtDate(a.due_date)}`}{a.description && ` · ${a.description}`}</p></div>
                        <div className="flex items-center gap-1">
                          <Select className="w-48" aria-label={`Status of ${a.title}`} value={a.status} onValueChange={(status) => run(() => saveAction(id, a.id, { status }))} options={opts(ACTION_STATUS)} />
                          <Button variant="ghost" size="icon-sm" aria-label={`Edit ${a.title}`} onClick={() => setAction(a)}><Pencil /></Button>
                          <Button variant="ghost" size="icon-sm" aria-label={`Remove ${a.title}`} onClick={() => run(() => deleteAction(id, a.id))}><Trash2 /></Button>
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}
            {tab === 'history' && (d.history.length === 0 ? <p className="text-sm text-text-secondary">Nothing recorded yet.</p> : (
              <ul className="space-y-2 text-sm">
                {d.history.map((h) => <li key={h.id}><p className="text-navy">{h.description}</p><p className="text-support text-text-secondary">{[h.first_name, h.last_name].filter(Boolean).join(' ')} · {fmtDate(h.created_at)}</p></li>)}
              </ul>
            ))}
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}

function ActionForm({ plan, action, competencies, onClose }: { plan: number; action: PlanAction | null; competencies?: { id: number; name: string }[]; onClose: () => void }) {
  const [v, setV] = React.useState({
    title: action?.title ?? '', action_type: action?.action_type ?? 'milestone', status: action?.status ?? 'pending',
    competency_id: action?.competency_id ? String(action.competency_id) : NONE, due_date: action?.due_date?.slice(0, 10) ?? '', description: action?.description ?? '',
  });
  const { run, busy } = useRun();
  const set = (patch: Partial<typeof v>) => setV((s) => ({ ...s, ...patch }));

  return (
    <div className="space-y-2 rounded-control border border-border p-3">
      <Field label="Action" required>{(p) => <Input {...p} maxLength={191} value={v.title} onChange={(e) => set({ title: e.target.value })} placeholder="e.g. Lead a cross-functional project" />}</Field>
      <div className="grid gap-2 sm:grid-cols-2">
        <Field label="Type">{(p) => <Select {...p} value={v.action_type} onValueChange={(action_type) => set({ action_type })} options={opts(TYPES)} />}</Field>
        <Field label="Status">{(p) => <Select {...p} value={v.status} onValueChange={(status) => set({ status })} options={opts(ACTION_STATUS)} />}</Field>
        <Field label="Competency">{(p) => <Select {...p} value={v.competency_id} onValueChange={(competency_id) => set({ competency_id })} options={picks(competencies, 'Not set')} />}</Field>
        <Field label="Due date">{(p) => <Input {...p} type="date" value={v.due_date} onChange={(e) => set({ due_date: e.target.value })} />}</Field>
      </div>
      <Field label="Description">{(p) => <Textarea {...p} rows={2} value={v.description} onChange={(e) => set({ description: e.target.value })} />}</Field>
      <div className="flex justify-end gap-2">
        <Button size="sm" variant="outline" onClick={onClose}>Cancel</Button>
        <Button size="sm" loading={busy} disabled={!v.title.trim()} onClick={() => run(() => saveAction(plan, action?.id ?? null, { ...v, title: v.title.trim(), competency_id: pick(v.competency_id), due_date: v.due_date || null, description: v.description || null }), onClose)}>Save action</Button>
      </div>
    </div>
  );
}

function Paths({ options }: { options?: PlanOptions }) {
  const { ready } = useLive();
  const list = useQuery({ queryKey: ['live', 'career-paths'], queryFn: fetchCareerPaths, enabled: ready });
  const [search, setSearch] = React.useState('');
  const [status, setStatus] = React.useState(NONE);
  const [edit, setEdit] = React.useState<CareerPath | 'new' | null>(null);
  const [removing, setRemoving] = React.useState<CareerPath | null>(null);
  const { run } = useRun();
  const rows = (list.data ?? []).filter((p) => (status === NONE || p.status === status) && p.name.toLowerCase().includes(search.trim().toLowerCase()));

  return (
    <Card className="overflow-hidden">
      <div className="flex flex-wrap items-center gap-2 border-b border-border p-3">
        <div className="min-w-52 flex-1"><Input aria-label="Search career paths" leading={<Search aria-hidden />} value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search career paths…" /></div>
        <Select className="w-48" aria-label="Status" value={status} onValueChange={setStatus} options={[{ value: NONE, label: 'Status: all' }, ...Object.entries(PATH_STATUS).map(([value, label]) => ({ value, label }))]} />
        <Button onClick={() => setEdit('new')}><Plus />New career path</Button>
      </div>
      {list.isError ? <ErrorState description={(list.error as Error).message} onRetry={() => list.refetch()} />
        : !list.data ? <Loading />
        : rows.length === 0 ? <EmptyState title="No career paths" description="A path is a list of job roles in the order a person moves through them." />
        : (
          <Table head={['Path name', 'Role progression', 'Steps', 'Linked plans', 'Status', 'Created', 'Actions']}>
            {rows.map((p) => (
              <tr key={p.id}>
                <Td className="font-medium text-navy">{p.name}{p.job_family && <span className="block text-support font-normal text-text-secondary">{p.job_family}</span>}</Td>
                <Td>{p.steps.map((s) => s.jobrole).join(' → ')}</Td>
                <Td className="tabular">{p.steps.length}</Td>
                <Td className="tabular">{p.linked_plans}</Td>
                <Td><Chip status={p.status} label={PATH_STATUS[p.status]} /></Td>
                <Td className="whitespace-nowrap">{p.created_at ? fmtDate(p.created_at) : '-'}</Td>
                <Td className="whitespace-nowrap">
                  <Button variant="ghost" size="icon-sm" aria-label={`Edit ${p.name}`} onClick={() => setEdit(p)}><Pencil /></Button>
                  <Button variant="ghost" size="icon-sm" aria-label={`Delete ${p.name}`} onClick={() => setRemoving(p)}><Trash2 /></Button>
                </Td>
              </tr>
            ))}
          </Table>
        )}
      {edit && <PathForm path={edit === 'new' ? null : edit} options={options} onClose={() => setEdit(null)} />}
      <ConfirmDialog open={!!removing} onOpenChange={(o) => !o && setRemoving(null)} title="Delete this career path?" description={removing?.name ?? ''}
        confirmLabel="Delete" destructive onConfirm={() => removing && run(() => deleteCareerPath(removing.id), () => setRemoving(null))} />
    </Card>
  );
}

function PathForm({ path, options, onClose }: { path: CareerPath | null; options?: PlanOptions; onClose: () => void }) {
  const [v, setV] = React.useState({ name: path?.name ?? '', description: path?.description ?? '', department_id: path?.department_id ? String(path.department_id) : NONE, job_family: path?.job_family ?? '', status: path?.status ?? 'draft' });
  const [steps, setSteps] = React.useState<number[]>(path?.steps.map((s) => s.jobrole_id) ?? []);
  const { run, busy } = useRun();
  const set = (patch: Partial<typeof v>) => setV((s) => ({ ...s, ...patch }));
  const name = (id: number) => options?.roles.find((r) => r.id === id)?.name ?? path?.steps.find((s) => s.jobrole_id === id)?.jobrole ?? `Role ${id}`;
  const move = (i: number, by: number) => setSteps((s) => { const next = [...s]; [next[i], next[i + by]] = [next[i + by], next[i]]; return next; });

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent size="lg" title={path ? 'Edit career path' : 'New career path'} description="Put the job roles in the order a person moves through them.">
        <div className="max-h-[70vh] space-y-3 overflow-y-auto">
          <Field label="Path name" required>{(p) => <Input {...p} maxLength={191} value={v.name} onChange={(e) => set({ name: e.target.value })} placeholder="e.g. Engineering Leadership Path" />}</Field>
          <div className="grid gap-3 sm:grid-cols-3">
            <Field label="Department">{(p) => <Select {...p} value={v.department_id} onValueChange={(department_id) => set({ department_id })} options={picks(options?.departments, 'Not set')} />}</Field>
            <Field label="Job family">{(p) => <Input {...p} maxLength={191} value={v.job_family} onChange={(e) => set({ job_family: e.target.value })} />}</Field>
            <Field label="Status">{(p) => <Select {...p} value={v.status} onValueChange={(status) => set({ status })} options={Object.entries(PATH_STATUS).map(([value, label]) => ({ value, label }))} />}</Field>
          </div>
          <Field label="Description">{(p) => <Textarea {...p} rows={2} value={v.description} onChange={(e) => set({ description: e.target.value })} placeholder="What does this path represent?" />}</Field>
          <Field label="Add a role" required>{(p) => <Select {...p} value={NONE} onValueChange={(id) => id !== NONE && setSteps((s) => [...s, Number(id)])} options={picks(options?.roles.filter((r) => !steps.includes(r.id)), 'Select role')} />}</Field>
          <ol className="space-y-1">
            {steps.map((id, i) => (
              <li key={id} className="flex items-center justify-between gap-2 rounded-control border border-border px-3 py-1.5 text-sm text-navy">
                <span>{i + 1}. {name(id)}</span>
                <span>
                  <Button variant="ghost" size="icon-sm" aria-label={`Move ${name(id)} up`} disabled={i === 0} onClick={() => move(i, -1)}><ArrowUp /></Button>
                  <Button variant="ghost" size="icon-sm" aria-label={`Move ${name(id)} down`} disabled={i === steps.length - 1} onClick={() => move(i, 1)}><ArrowDown /></Button>
                  <Button variant="ghost" size="icon-sm" aria-label={`Remove ${name(id)}`} onClick={() => setSteps((s) => s.filter((x) => x !== id))}><X /></Button>
                </span>
              </li>
            ))}
          </ol>
        </div>
        <div className="flex justify-end gap-2 pt-3">
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button loading={busy} disabled={!v.name.trim() || steps.length < 2} onClick={() => run(() => saveCareerPath(path?.id ?? null, { ...v, name: v.name.trim(), department_id: pick(v.department_id), job_family: v.job_family || null, description: v.description || null, steps }), onClose)}>Save path</Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

function ExplorerView({ options }: { options?: PlanOptions }) {
  const { ready } = useLive();
  const [user, setUser] = React.useState(NONE);
  const record = useQuery({ queryKey: ['live', 'career-explorer', user], queryFn: () => fetchExplorer(Number(user)), enabled: ready && user !== NONE });
  const d = record.data;

  return (
    <div className="space-y-4">
      <Card className="flex flex-wrap items-center gap-3 p-3">
        <Select className="w-48" aria-label="Employee" value={user} onValueChange={setUser} options={picks(options?.employees, 'Select employee')} />
        {d && <p className="text-sm text-text-secondary">Current role: <span className="font-semibold text-navy">{d.current_role ?? 'No job role'}</span></p>}
      </Card>
      {user === NONE ? <Card><EmptyState title="Choose an employee" description="Their next role on a career path, and what it needs, appear here." /></Card>
        : record.isError ? <Card><ErrorState description={(record.error as Error).message} onRetry={() => record.refetch()} /></Card>
        : !d ? <Card><Loading /></Card>
        : d.paths.length === 0 ? <Card><EmptyState title="Not on a career path" description="No career path includes this person's job role." /></Card>
        : d.paths.map((p) => (
          <Card key={p.id} className="space-y-3 p-4">
            <h2 className="font-semibold text-navy">{p.name}</h2>
            <div className="flex flex-wrap items-center gap-1 text-sm">{p.steps.map((s, i) => <React.Fragment key={i}>{i > 0 && <span aria-hidden className="text-text-secondary">→</span>}<Badge variant={s.current ? 'success' : 'neutral'}>{s.jobrole}</Badge></React.Fragment>)}</div>
            {!p.next_role ? <p className="text-sm text-text-secondary">This is the last role on the path.</p> : p.needs.length === 0 ? <p className="text-sm text-text-secondary">Next role: {p.next_role}. It has no competency requirements yet.</p> : (
              <>
                <p className="text-sm text-navy">Next role: <span className="font-semibold">{p.next_role}</span> · {p.needs.filter((n) => n.level !== null && n.level >= n.required).length} of {p.needs.length} requirements already met</p>
                <Table head={['Competency', 'Needed', 'Current', 'Status']}>
                  {p.needs.map((n) => (
                    <tr key={n.id}><Td className="font-medium text-navy">{n.name}</Td><Td>{n.required}</Td><Td>{n.level ?? '-'}</Td>
                      <Td>{n.level === null ? <Badge variant="neutral">Not assessed</Badge> : n.level >= n.required ? <Badge variant="success">Met</Badge> : <Badge variant="warning">Gap</Badge>}</Td></tr>
                  ))}
                </Table>
              </>
            )}
          </Card>
        ))}
    </div>
  );
}
