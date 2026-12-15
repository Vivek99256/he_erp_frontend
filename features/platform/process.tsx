'use client';
import * as React from 'react';
import { ArrowLeft, ArrowRight, Plus, Rocket, Trash2 } from 'lucide-react';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Field } from '@/components/ui/field';
import { Input, Textarea } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { Switch } from '@/components/ui/checkbox';
import type { CustomProps } from '@/features/engine/types';
import { toast } from '@/stores/toast-store';
import { Meta, Page, StepRibbon } from './shared';

const STEPS = [
  { id: 'source', label: 'Source', hint: 'Where it starts' }, { id: 'process', label: 'Process', hint: 'Name and owner' }, { id: 'workflow', label: 'Workflow', hint: 'Who approves' },
  { id: 'tasks', label: 'Tasks', hint: 'Work to do' }, { id: 'publish', label: 'Publish', hint: 'Review and go' },
];
const SOURCES = ['Admission form', 'Fee concession request', 'Student leave application', 'Certificate request', 'Purchase requisition', 'Custom form'];
const ROLES = ['Class mentor', 'Head of department', 'Accounts officer', 'Registrar', 'Principal', 'Warden'];
const MODULES = ['Admissions', 'Finance', 'Front desk', 'Registry', 'Stores', 'Hostel'];

export function ProcessBuilderScreen({ label }: CustomProps) {
  const [i, setI] = React.useState(0);
  const [source, setSource] = React.useState('');
  const [proc, setProc] = React.useState({ name: '', module: '', owner: '', description: '' });
  const [flow, setFlow] = React.useState<string[]>(['Head of department']);
  const [tasks, setTasks] = React.useState<{ title: string; role: string; days: string }[]>([{ title: 'Verify documents', role: 'Registrar', days: '2' }]);
  const [notify, setNotify] = React.useState(true);
  const [busy, setBusy] = React.useState(false);

  const valid = [!!source, !!proc.name.trim() && !!proc.module, flow.length > 0, tasks.length > 0 && tasks.every((t) => t.title.trim()), true][i];
  const publish = async () => { setBusy(true); await new Promise((r) => setTimeout(r, 800)); setBusy(false); toast.success(`${proc.name || 'Process'} published`, 'Sample screen: nothing was saved'); };

  return (
    <Page title={label} description="Turn a form into a process: choose where it starts, who approves and which tasks follow.">
      <Card className="mb-4 p-2"><StepRibbon steps={STEPS} current={i} onSelect={setI} done={(k) => k < i} /></Card>
      <Card className="mx-auto max-w-3xl p-6">
        {i === 0 && (
          <div className="space-y-4">
            <div><h2 className="text-section text-navy">Choose the source</h2><p className="text-sm text-text-secondary">The form or event that starts this process.</p></div>
            <Field label="Source" required>{(a) => <Select {...a} value={source} onValueChange={setSource} options={SOURCES.map((s) => ({ value: s, label: s }))} />}</Field>
          </div>)}
        {i === 1 && (
          <div className="space-y-4">
            <div><h2 className="text-section text-navy">Describe the process</h2></div>
            <div className="grid gap-4 md:grid-cols-2">
              <Field label="Process name" required>{(a) => <Input {...a} value={proc.name} onChange={(e) => setProc((p) => ({ ...p, name: e.target.value }))} placeholder="e.g. Hostel fee concession" />}</Field>
              <Field label="Module" required>{(a) => <Select {...a} value={proc.module} onValueChange={(v) => setProc((p) => ({ ...p, module: v }))} options={MODULES.map((s) => ({ value: s, label: s }))} />}</Field>
              <Field label="Owner role">{(a) => <Select {...a} value={proc.owner} onValueChange={(v) => setProc((p) => ({ ...p, owner: v }))} options={ROLES.map((s) => ({ value: s, label: s }))} />}</Field>
              <div className="md:col-span-2"><Field label="Description">{(a) => <Textarea {...a} value={proc.description} onChange={(e) => setProc((p) => ({ ...p, description: e.target.value }))} rows={3} />}</Field></div>
            </div>
          </div>)}
        {i === 2 && (
          <div className="space-y-4">
            <div><h2 className="text-section text-navy">Approval steps</h2><p className="text-sm text-text-secondary">Approvals run in the order shown.</p></div>
            <ol className="space-y-3">
              {flow.map((role, k) => (
                <li key={k} className="flex items-end gap-3">
                  <span className="mb-2 flex size-7 shrink-0 items-center justify-center rounded-full bg-primary-soft text-support font-semibold text-primary tabular">{k + 1}</span>
                  <div className="min-w-0 flex-1"><Field label={`Approver for step ${k + 1}`}>{(a) => <Select {...a} value={role} onValueChange={(v) => setFlow((f) => f.map((x, n) => (n === k ? v : x)))} options={ROLES.map((s) => ({ value: s, label: s }))} />}</Field></div>
                  <Button variant="ghost" size="icon" aria-label={`Remove step ${k + 1}`} disabled={flow.length === 1} onClick={() => setFlow((f) => f.filter((_, n) => n !== k))}><Trash2 /></Button>
                </li>))}
            </ol>
            <Button variant="outline" size="sm" onClick={() => setFlow((f) => [...f, ROLES[0]])}><Plus />Add approval step</Button>
          </div>)}
        {i === 3 && (
          <div className="space-y-4">
            <div><h2 className="text-section text-navy">Follow-up tasks</h2><p className="text-sm text-text-secondary">Tasks created automatically once the final approval is given.</p></div>
            {tasks.map((t, k) => (
              <div key={k} className="grid gap-3 rounded-control border border-border p-3 md:grid-cols-[1fr_1fr_6rem_auto] md:items-end">
                <Field label="Task">{(a) => <Input {...a} value={t.title} onChange={(e) => setTasks((x) => x.map((y, n) => (n === k ? { ...y, title: e.target.value } : y)))} />}</Field>
                <Field label="Assign to">{(a) => <Select {...a} value={t.role} onValueChange={(v) => setTasks((x) => x.map((y, n) => (n === k ? { ...y, role: v } : y)))} options={ROLES.map((s) => ({ value: s, label: s }))} />}</Field>
                <Field label="Due (days)">{(a) => <Input {...a} type="number" min={1} value={t.days} onChange={(e) => setTasks((x) => x.map((y, n) => (n === k ? { ...y, days: e.target.value } : y)))} />}</Field>
                <Button variant="ghost" size="icon" aria-label={`Remove task ${k + 1}`} onClick={() => setTasks((x) => x.filter((_, n) => n !== k))}><Trash2 /></Button>
              </div>))}
            <Button variant="outline" size="sm" onClick={() => setTasks((x) => [...x, { title: '', role: ROLES[0], days: '3' }])}><Plus />Add task</Button>
          </div>)}
        {i === 4 && (
          <div className="space-y-4">
            <div><h2 className="text-section text-navy">Review and publish</h2></div>
            <Meta cols={2} items={[['Source', source || 'Not chosen'], ['Process', proc.name || 'Not named'], ['Module', proc.module || 'Not chosen'], ['Owner', proc.owner || 'Not set'], ['Approval steps', flow.join(', ')], ['Tasks', `${tasks.length} (${tasks.map((t) => t.title || 'Untitled').join(', ')})`]]} />
            <div className="flex items-center gap-3 border-t border-border pt-4"><Switch id="notify" checked={notify} onCheckedChange={setNotify} aria-label="Notify approvers" /><label htmlFor="notify" className="text-sm">Notify approvers by email and push when a request arrives</label></div>
            {(!source || !proc.name || !proc.module) && <Alert variant="warning" title="Details missing">Go back to the Source and Process steps to finish them before publishing.</Alert>}
          </div>)}

        <div className="mt-6 flex items-center justify-between border-t border-border pt-4">
          <Button variant="outline" onClick={() => setI((n) => n - 1)} disabled={i === 0}><ArrowLeft />Back</Button>
          {i < STEPS.length - 1
            ? <Button onClick={() => setI((n) => n + 1)} disabled={!valid}>Next<ArrowRight /></Button>
            : <Button onClick={publish} loading={busy} disabled={!source || !proc.name || !proc.module}><Rocket />Publish process</Button>}
        </div>
      </Card>
    </Page>
  );
}
