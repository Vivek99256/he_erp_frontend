'use client';
import * as React from 'react';
import { ArrowRight, CheckCircle2, Circle, CircleDot, Rocket } from 'lucide-react';
import { StatusBadge } from '@/components/ui/badge';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Checkbox, OptionLabel } from '@/components/ui/checkbox';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { Progress } from '@/components/ui/progress';
import type { CustomProps } from '@/features/engine/types';
import { cn } from '@/lib/utils';
import { toast } from '@/stores/toast-store';
import { Page } from './shared';

interface JStep { id: string; title: string; group: 'Master' | 'Entry' | 'Report'; help: string; tasks: string[] }
interface JModule { id: string; name: string; steps: JStep[] }

const MODULES: JModule[] = [
  { id: 'setup', name: 'Institute setup', steps: [
    { id: 'profile', title: 'Institute profile', group: 'Master', help: 'Name, address, affiliation and logo used on every print-out.', tasks: ['Enter institute name and address', 'Upload logo', 'Add affiliation number'] },
    { id: 'years', title: 'Academic years', group: 'Master', help: 'Create the current year and mark one as active.', tasks: ['Create 2026-27', 'Define terms', 'Set active year'] },
    { id: 'roles', title: 'Roles and users', group: 'Entry', help: 'Create staff accounts and map them to roles.', tasks: ['Review default roles', 'Invite administrators', 'Invite accounts staff'] },
    { id: 'audit', title: 'Audit log check', group: 'Report', help: 'Confirm that setup changes appear in the audit log.', tasks: ['Open the audit log', 'Find your last change'] },
  ] },
  { id: 'academics', name: 'Academics', steps: [
    { id: 'programs', title: 'Programs and courses', group: 'Master', help: 'Programs, branches, semesters and subjects.', tasks: ['Add programs', 'Add branches', 'Add subjects per semester'] },
    { id: 'divisions', title: 'Divisions and batches', group: 'Master', help: 'Sections and practical batches per semester.', tasks: ['Create divisions', 'Create practical batches'] },
    { id: 'timetable', title: 'Timetable', group: 'Entry', help: 'Weekly periods with faculty and rooms.', tasks: ['Define periods', 'Assign faculty', 'Publish timetable'] },
    { id: 'syllabus', title: 'Syllabus coverage report', group: 'Report', help: 'Check that every subject has units and topics.', tasks: ['Run the report'] },
  ] },
  { id: 'fees', name: 'Fees', steps: [
    { id: 'heads', title: 'Fee heads and structure', group: 'Master', help: 'Heads, amounts and instalments per program.', tasks: ['Add fee heads', 'Create structure', 'Set instalment dates'] },
    { id: 'concession', title: 'Concession rules', group: 'Master', help: 'Scholarships and concession categories.', tasks: ['Add categories', 'Set approval workflow'] },
    { id: 'opening', title: 'Opening balances', group: 'Entry', help: 'Carry over dues from the previous system.', tasks: ['Import opening dues', 'Verify totals with accounts'] },
    { id: 'verify', title: 'Fees verification', group: 'Report', help: 'Compare collected and receivable totals.', tasks: ['Run receivable report', 'Sign off with accounts officer'] },
  ] },
  { id: 'hr', name: 'Human resources', steps: [
    { id: 'depts', title: 'Departments and designations', group: 'Master', help: 'Staff structure used by payroll and leave.', tasks: ['Add departments', 'Add designations'] },
    { id: 'staff', title: 'Staff records', group: 'Entry', help: 'Import or add faculty and staff.', tasks: ['Import staff list', 'Check missing documents'] },
    { id: 'leave', title: 'Leave policy', group: 'Master', help: 'Leave types, yearly quota and carry forward.', tasks: ['Add leave types', 'Set quotas'] },
  ] },
];
const START: Record<string, string[]> = { setup: ['profile', 'years', 'roles'], academics: ['programs'], fees: [], hr: [] };

export function OnboardingScreen({ label }: CustomProps) {
  const [done, setDone] = React.useState<Record<string, string[]>>(() => Object.fromEntries(Object.entries(START).map(([m, ids]) => [m, ids])));
  const [checked, setChecked] = React.useState<Record<string, boolean>>({});
  const [mod, setMod] = React.useState(MODULES[0].id);
  const [stepId, setStepId] = React.useState<string | null>(null);
  const [live, setLive] = React.useState(false);
  const m = MODULES.find((x) => x.id === mod)!;
  const pct = (x: JModule) => Math.round(((done[x.id]?.length ?? 0) / x.steps.length) * 100);
  const total = MODULES.reduce((a, x) => a + x.steps.length, 0); const finished = MODULES.reduce((a, x) => a + (done[x.id]?.length ?? 0), 0);
  const overall = Math.round((finished / total) * 100);
  const step = m.steps.find((s) => s.id === stepId);
  const isDone = (s: JStep) => done[m.id]?.includes(s.id);
  const firstOpen = m.steps.find((s) => !isDone(s));
  const complete = (s: JStep) => { setDone((d) => ({ ...d, [m.id]: Array.from(new Set([...(d[m.id] ?? []), s.id])) })); setStepId(null); toast.success(`${s.title} marked complete`, 'Sample screen: progress is kept in this page only'); };
  const tick = (s: JStep, t: string) => setChecked((c) => ({ ...c, [`${m.id}.${s.id}.${t}`]: !c[`${m.id}.${s.id}.${t}`] }));

  return (
    <Page title={label} description="Set up each module in order, then go live."
      actions={<Button onClick={() => setLive(true)}><Rocket />Go live summary</Button>}>
      <Card className="mb-4 p-4">
        <div className="flex flex-wrap items-center justify-between gap-2"><p className="text-sm font-medium text-navy">Overall readiness</p><span className="tabular text-sm text-text-secondary">{finished} of {total} steps done</span></div>
        <div className="mt-2 flex items-center gap-3"><Progress value={overall} label="Overall readiness" tone={overall === 100 ? 'success' : 'primary'} /><span className="tabular text-sm font-semibold">{overall}%</span></div>
      </Card>

      <div className="mb-4 flex gap-3 overflow-x-auto pb-1 no-scrollbar" role="tablist" aria-label="Modules">
        {MODULES.map((x) => (
          <button key={x.id} role="tab" aria-selected={x.id === mod} type="button" onClick={() => setMod(x.id)} className={cn('w-48 shrink-0 rounded-card border p-3 text-left transition-colors', x.id === mod ? 'border-primary bg-primary-soft' : 'border-border bg-surface hover:border-sky')}>
            <p className={cn('text-sm font-semibold', x.id === mod ? 'text-primary' : 'text-navy')}>{x.name}</p>
            <div className="mt-2 flex items-center gap-2"><Progress value={pct(x)} label={`${x.name} progress`} tone={pct(x) === 100 ? 'success' : 'primary'} /><span className="tabular text-support text-text-secondary">{pct(x)}%</span></div>
          </button>
        ))}
      </div>

      <Card className="p-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-section text-navy">{m.name} journey</h2>
          {firstOpen ? <Button size="sm" onClick={() => setStepId(firstOpen.id)}>Continue with {firstOpen.title}<ArrowRight /></Button> : <StatusBadge status="Completed" />}
        </div>
        <ol className="flex gap-3 overflow-x-auto pb-2 no-scrollbar">
          {m.steps.map((s, i) => {
            const d = isDone(s); const current = firstOpen?.id === s.id;
            return (
              <li key={s.id} className="w-56 shrink-0">
                <button type="button" onClick={() => setStepId(s.id)} className={cn('flex h-full w-full flex-col rounded-card border p-4 text-left transition-colors hover:border-sky', current ? 'border-primary' : 'border-border')}>
                  <span className="flex items-center justify-between"><span className="text-support text-text-secondary">Step {i + 1} - {s.group}</span>{d ? <CheckCircle2 className="size-5 text-success-fg" aria-label="Done" /> : current ? <CircleDot className="size-5 text-primary" aria-label="Up next" /> : <Circle className="size-5 text-subtle" aria-label="Not started" />}</span>
                  <span className="mt-1 text-sm font-semibold text-navy">{s.title}</span>
                  <span className="mt-1 line-clamp-2 text-support text-text-secondary">{s.help}</span>
                  <span className="mt-auto pt-3"><StatusBadge status={d ? 'Completed' : current ? 'In progress' : 'Not started'} /></span>
                </button>
              </li>
            );
          })}
        </ol>
      </Card>

      <Dialog open={!!step} onOpenChange={(o) => !o && setStepId(null)}>
        {step && (
          <DialogContent kind="drawer" size="md" title={step.title} description={`${m.name} - ${step.group}`}
            footer={<><Button variant="outline" onClick={() => toast.info(`Open ${step.title}`, 'Sample screen: no server is connected')}>Open screen</Button>{!isDone(step) && <Button onClick={() => complete(step)}>Mark complete</Button>}</>}>
            <p className="text-sm text-text-secondary">{step.help}</p>
            <h3 className="mb-3 mt-5 text-card-title text-navy">Checklist</h3>
            <ul className="space-y-3">
              {step.tasks.map((t) => { const id = `${m.id}-${step.id}-${t}`.replace(/\s+/g, '-'); return <li key={t} className="flex items-center gap-2"><Checkbox id={id} checked={isDone(step) || !!checked[`${m.id}.${step.id}.${t}`]} disabled={isDone(step)} onCheckedChange={() => tick(step, t)} /><OptionLabel id={id}>{t}</OptionLabel></li>; })}
            </ul>
          </DialogContent>
        )}
      </Dialog>

      <Dialog open={live} onOpenChange={setLive}>
        <DialogContent size="md" title="Go live summary" description="Check every module before opening the system to students and staff."
          footer={<><Button variant="outline" onClick={() => setLive(false)}>Keep setting up</Button><Button disabled={overall < 100} onClick={() => { toast.success('Marked as live', 'Sample screen: no server is connected'); setLive(false); }}><Rocket />Go live</Button></>}>
          {overall < 100 && <Alert variant="warning" title="Not ready yet" className="mb-4">{total - finished} steps are still open. Go live unlocks when every step is complete.</Alert>}
          <ul className="space-y-3">{MODULES.map((x) => <li key={x.id} className="flex items-center justify-between gap-3"><span className="text-sm font-medium">{x.name}</span><span className="flex items-center gap-2"><span className="tabular text-support text-text-secondary">{done[x.id]?.length ?? 0}/{x.steps.length}</span><StatusBadge status={pct(x) === 100 ? 'Completed' : pct(x) === 0 ? 'Not started' : 'In progress'} /></span></li>)}</ul>
        </DialogContent>
      </Dialog>
    </Page>
  );
}
