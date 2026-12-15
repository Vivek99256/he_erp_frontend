'use client';
import * as React from 'react';
import type { ColumnDef } from '@tanstack/react-table';
import { CheckCircle2, CircleDashed, Clock, Eye, PauseCircle, Plus, XCircle } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { MetricCard } from '@/components/cards/cards';
import { EnterpriseDataTable } from '@/components/tables/enterprise-data-table';
import { Avatar } from '@/components/ui/avatar';
import { StatusBadge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { dateBetween, facultyName, fmtDate, rngFor } from '@/lib/mock/gen';
import type { CustomProps } from '@/features/engine/types';
import { cn } from '@/lib/utils';
import { Page, sampleToast } from './shared';

type StepState = 'Approved' | 'Pending' | 'Not started' | 'Rejected' | 'On hold';
interface Step { role: string; approver: string; sla: string }
interface Def { id: string; name: string; module: string; trigger: string; steps: Step[]; version: string; status: string; runs30: number; updated: string }
interface Run { id: string; wf: Def; subject: string; by: string; started: string; status: 'In progress' | 'Completed' | 'Rejected' | 'On hold'; at: number; states: StepState[]; comments: string[] }

const SPECS: { name: string; module: string; trigger: string; roles: string[] }[] = [
  { name: 'Admission approval', module: 'Admissions', trigger: 'Application submitted', roles: ['Admission officer', 'Head of department', 'Principal'] },
  { name: 'Fee concession', module: 'Finance', trigger: 'Concession requested', roles: ['Accounts clerk', 'Accounts officer', 'Principal'] },
  { name: 'Student leave', module: 'Front desk', trigger: 'Leave applied', roles: ['Class mentor', 'Head of department'] },
  { name: 'Purchase requisition', module: 'Stores', trigger: 'Requisition raised', roles: ['Store keeper', 'Head of department', 'Accounts officer', 'Registrar'] },
  { name: 'Certificate request', module: 'Registry', trigger: 'Request submitted', roles: ['Registry clerk', 'Registrar'] },
  { name: 'Hostel allotment', module: 'Hostel', trigger: 'Room requested', roles: ['Warden', 'Chief warden'] },
  { name: 'Exam re-evaluation', module: 'Examinations', trigger: 'Re-evaluation requested', roles: ['Exam cell', 'Controller of examinations'] },
  { name: 'Faculty leave', module: 'HR', trigger: 'Leave applied', roles: ['Head of department', 'HR officer', 'Principal'] },
];
const SUBJECTS = ['Aarav Sharma', 'Diya Patel', 'Rohan Iyer', 'Meera Nair', 'REQ-2291', 'Kavya Reddy', 'Arjun Mehta', 'Sneha Das', 'Karan Singh', 'Isha Gupta'];

function build() {
  const r = rngFor('platform|workflows');
  const defs: Def[] = SPECS.map((s, i) => ({
    id: `WF-${100 + i}`, name: s.name, module: s.module, trigger: s.trigger, version: `v${r.int(1, 4)}.${r.int(0, 3)}`,
    steps: s.roles.map((role) => ({ role, approver: facultyName(r), sla: `${r.pick([1, 2, 3, 5])} days` })),
    status: r.weighted(['Active', 'Draft', 'Archived'], [6, 2, 1]), runs30: r.int(4, 120), updated: dateBetween(r, '2026-06-01', '2026-12-10'),
  }));
  const runs: Run[] = Array.from({ length: 28 }, (_, i) => {
    const wf = r.pick(defs.filter((d) => d.status !== 'Draft'));
    const status = r.weighted(['In progress', 'Completed', 'Rejected', 'On hold'] as const, [5, 5, 1, 1]);
    const n = wf.steps.length; const at = status === 'Completed' ? n : r.int(0, n - 1);
    const states: StepState[] = wf.steps.map((_, k) => (status === 'Completed' ? 'Approved' : k < at ? 'Approved' : k === at ? (status === 'In progress' ? 'Pending' : status === 'Rejected' ? 'Rejected' : 'On hold') : 'Not started'));
    return { id: `RUN-${4000 + i * 7}`, wf, subject: r.pick(SUBJECTS), by: facultyName(r), started: dateBetween(r, '2026-11-15', '2026-12-14'), status, at, states, comments: wf.steps.map(() => r.pick(['Documents verified', 'Within policy', 'Approved as requested', 'Please attach supporting proof', 'Budget available'])) };
  });
  return { defs, runs };
}

const stateIcon: Record<StepState, { Icon: LucideIcon; cls: string }> = {
  Approved: { Icon: CheckCircle2, cls: 'bg-success/10 text-success-fg' },
  Pending: { Icon: Clock, cls: 'bg-warning/10 text-warning-fg' },
  Rejected: { Icon: XCircle, cls: 'bg-danger/10 text-danger-fg' },
  'On hold': { Icon: PauseCircle, cls: 'bg-warning/10 text-warning-fg' },
  'Not started': { Icon: CircleDashed, cls: 'bg-background text-subtle border border-border' },
};

/** Vertical ladder: one rung per approval step with approver, SLA and state. */
function StepLadder({ steps, states, comments }: { steps: Step[]; states?: StepState[]; comments?: string[] }) {
  return (
    <ol className="space-y-0">
      {steps.map((s, i) => {
        const st = states?.[i]; const m = st ? stateIcon[st] : stateIcon['Not started'];
        return (
          <li key={s.role} className="relative flex gap-3 pb-5 last:pb-0">
            {i < steps.length - 1 && <span className="absolute left-[17px] top-9 h-[calc(100%-2.25rem)] w-px bg-border" aria-hidden />}
            <span className={cn('relative flex size-9 shrink-0 items-center justify-center rounded-full', m.cls)}><m.Icon className="size-5" aria-hidden /></span>
            <div className="min-w-0 flex-1 rounded-control border border-border p-3">
              <div className="flex flex-wrap items-center justify-between gap-2"><p className="text-sm font-semibold text-navy">Step {i + 1}: {s.role}</p>{st && <StatusBadge status={st} />}</div>
              <div className="mt-2 flex items-center gap-2"><Avatar name={s.approver} size="sm" /><span className="text-sm">{s.approver}</span><span className="text-support text-subtle">SLA {s.sla}</span></div>
              {st && st !== 'Not started' && comments?.[i] && <p className="mt-2 text-support text-text-secondary">{comments[i]}</p>}
            </div>
          </li>
        );
      })}
    </ol>
  );
}

export function WorkflowsScreen({ label }: CustomProps) {
  const { defs, runs } = React.useMemo(build, []);
  const [open, setOpen] = React.useState<{ def: Def; run?: Run } | null>(null);

  const defCols = React.useMemo<ColumnDef<Def, any>[]>(() => [
    { accessorKey: 'name', header: 'Workflow', cell: ({ row }) => <div><p className="font-medium">{row.original.name}</p><p className="text-support text-subtle tabular">{row.original.id} - {row.original.version}</p></div> },
    { accessorKey: 'module', header: 'Module', filterFn: 'equalsString' },
    { accessorKey: 'trigger', header: 'Starts when' },
    { id: 'steps', header: 'Steps', accessorFn: (d) => d.steps.length, cell: ({ getValue }) => <span className="tabular">{getValue<number>()} approval steps</span> },
    { accessorKey: 'runs30', header: 'Runs (30 days)', cell: ({ getValue }) => <span className="tabular">{getValue<number>()}</span> },
    { accessorKey: 'status', header: 'Status', filterFn: 'equalsString', cell: ({ getValue }) => <StatusBadge status={getValue<string>()} /> },
    { accessorKey: 'updated', header: 'Updated', cell: ({ getValue }) => <span className="tabular text-subtle">{fmtDate(getValue<string>())}</span> },
  ], []);
  const runCols = React.useMemo<ColumnDef<Run, any>[]>(() => [
    { accessorKey: 'id', header: 'Run', cell: ({ getValue }) => <span className="tabular font-medium text-primary">{getValue<string>()}</span> },
    { id: 'wf', header: 'Workflow', accessorFn: (x) => x.wf.name },
    { accessorKey: 'subject', header: 'Subject' },
    { accessorKey: 'by', header: 'Started by' },
    { accessorKey: 'started', header: 'Started', cell: ({ getValue }) => <span className="tabular text-subtle">{fmtDate(getValue<string>())}</span> },
    { id: 'step', header: 'Current step', accessorFn: (x) => (x.status === 'Completed' ? 'All steps done' : x.wf.steps[x.at].role) },
    { accessorKey: 'status', header: 'Status', filterFn: 'equalsString', cell: ({ getValue }) => <StatusBadge status={getValue<string>()} /> },
  ], []);

  const view = open;
  return (
    <Page title={label} description="Approval flows that run across modules. Each run moves through its steps in order."
      actions={<Button onClick={() => sampleToast('New workflow')}><Plus />New workflow</Button>}>
      <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <MetricCard label="Active workflows" value={String(defs.filter((d) => d.status === 'Active').length)} />
        <MetricCard label="Runs in progress" value={String(runs.filter((x) => x.status === 'In progress').length)} hint="Waiting on an approver" />
        <MetricCard label="Completed (30 days)" value={String(runs.filter((x) => x.status === 'Completed').length)} />
        <MetricCard label="On hold or rejected" value={String(runs.filter((x) => x.status === 'On hold' || x.status === 'Rejected').length)} />
      </div>
      <Tabs defaultValue="defs">
        <TabsList><TabsTrigger value="defs">Definitions</TabsTrigger><TabsTrigger value="runs">Runs</TabsTrigger></TabsList>
        <TabsContent value="defs">
          <EnterpriseDataTable<Def> columns={defCols} data={defs} getRowId={(d) => d.id} exportName="workflows" searchPlaceholder="Search workflows..."
            filters={[{ id: 'status', label: 'Status', type: 'select', options: ['Active', 'Draft', 'Archived'].map((v) => ({ value: v, label: v })) }]}
            rowActions={[{ label: 'View steps', icon: <Eye />, onClick: (d) => setOpen({ def: d }) }, { label: 'Edit workflow', onClick: (d) => sampleToast(`Edit ${d.name}`) }]} />
        </TabsContent>
        <TabsContent value="runs">
          <EnterpriseDataTable<Run> columns={runCols} data={runs} getRowId={(x) => x.id} exportName="workflow-runs" searchPlaceholder="Search runs..."
            filters={[{ id: 'status', label: 'Status', type: 'select', options: ['In progress', 'Completed', 'Rejected', 'On hold'].map((v) => ({ value: v, label: v })) }]}
            rowActions={[{ label: 'View run', icon: <Eye />, onClick: (x) => setOpen({ def: x.wf, run: x }) }]} />
        </TabsContent>
      </Tabs>

      <Dialog open={!!view} onOpenChange={(o) => !o && setOpen(null)}>
        {view && (
          <DialogContent kind="drawer" size="lg" title={view.run ? `${view.run.id}: ${view.def.name}` : view.def.name}
            description={view.run ? `${view.run.subject}, started ${fmtDate(view.run.started)} by ${view.run.by}` : `Starts when: ${view.def.trigger}`}
            footer={view.run && view.run.status === 'In progress' ? <><Button variant="outline" onClick={() => sampleToast('Reminder sent to approver')}>Send reminder</Button><Button variant="destructive" onClick={() => sampleToast('Run cancelled')}>Cancel run</Button></> : <Button variant="outline" onClick={() => setOpen(null)}>Close</Button>}>
            {view.run && <div className="mb-4 flex items-center gap-2"><span className="text-sm text-text-secondary">Run status</span><StatusBadge status={view.run.status} /></div>}
            <StepLadder steps={view.def.steps} states={view.run?.states} comments={view.run?.comments} />
          </DialogContent>
        )}
      </Dialog>
    </Page>
  );
}
