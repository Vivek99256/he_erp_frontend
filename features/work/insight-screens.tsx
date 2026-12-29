'use client';
import * as React from 'react';
import { Download, Plus, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { EmptyState } from '@/components/ui/states';
import { fmtDate } from '@/lib/mock/gen';
import { fetchAllWork, fetchAudit, workDelete, workPost, type Task, type Work } from '@/services/work';
import { downloadCsv } from '@/features/competency/csv';
import { Table, Td } from '@/features/competency/shared';
import { Bars, byId, Loaded, STATE_WORDS, STATES, Tiles, useWorkRun } from './shared';

const count = (tasks: Task[], key: (t: Task) => string): [string, number][] => {
  const out = new Map<string, number>();
  tasks.forEach((t) => out.set(key(t), (out.get(key(t)) ?? 0) + 1));
  return [...out].sort((a, b) => b[1] - a[1]);
};

/** People & Competency > Task Management > Dashboard. */
export function WorkDashboardScreen() {
  return <Loaded name="all" load={fetchAllWork}>{(d) => <Dashboard data={d} />}</Loaded>;
}

function Dashboard({ data }: { data: Work }) {
  const [from, setFrom] = React.useState('');
  const [to, setTo] = React.useState('');
  const [priority, setPriority] = React.useState('0');
  const tasks = data.tasks.filter((t) => (!from || t.start_date >= from) && (!to || t.start_date <= to) && (priority === '0' || String(t.priority_id) === priority));
  const names = new Map(data.priorities.map((p) => [p.id, p.name]));
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2">
        <Input aria-label="Started from" type="date" className="w-40" value={from} onChange={(e) => setFrom(e.target.value)} />
        <Input aria-label="Started to" type="date" className="w-40" value={to} onChange={(e) => setTo(e.target.value)} />
        <Select className="w-48" aria-label="Priority" value={priority} onValueChange={setPriority} options={[{ value: '0', label: 'All priorities' }, ...byId(data.priorities)]} />
      </div>
      <Tiles items={[['Tasks', tasks.length], ['In progress', tasks.filter((t) => t.state === 'IN-PROGRESS').length], ['Overdue', tasks.filter((t) => t.overdue).length], ['Waiting approval', tasks.filter((t) => t.approval === 'pending').length]]} />
      <div className="grid gap-4 lg:grid-cols-3">
        <Bars title="By status" rows={count(tasks, (t) => STATE_WORDS[t.state])} />
        <Bars title="By priority" rows={count(tasks, (t) => names.get(t.priority_id ?? 0) ?? 'Not set')} />
        <Bars title="Open by person" rows={count(tasks.filter((t) => t.state !== 'COMPLETED'), (t) => t.assignee).slice(0, 10)} />
      </div>
    </div>
  );
}

/** People & Competency > Task Management > Reports & Analysis. */
export function WorkReportsScreen() {
  return <Loaded name="all" load={fetchAllWork}>{(d) => <Reports data={d} />}</Loaded>;
}

function Reports({ data }: { data: Work }) {
  const [kind, setKind] = React.useState('productivity');
  const people = count(data.tasks, (t) => t.assignee).map(([name]) => {
    const mine = data.tasks.filter((t) => t.assignee === name);
    const done = mine.filter((t) => t.state === 'COMPLETED');
    const onTime = done.filter((t) => !t.due_date || (t.completed_at ?? '').slice(0, 10) <= t.due_date);
    return [name, String(mine.length), String(done.length), done.length ? `${Math.round((onTime.length * 100) / done.length)}%` : '-', String(mine.reduce((n, t) => n + t.hours, 0))];
  });
  const delayed = data.tasks.filter((t) => t.due_date && (t.overdue || (t.completed_at ?? '').slice(0, 10) > t.due_date))
    .map((t) => [t.title, t.assignee, t.project ?? '-', t.due_date!, STATE_WORDS[t.state], String(Math.floor((new Date(t.completed_at?.slice(0, 10) ?? new Date().toLocaleDateString('en-CA')).getTime() - new Date(t.due_date!).getTime()) / 86400000))]);
  const [head, rows] = kind === 'productivity'
    ? [['Person', 'Tasks', 'Completed', 'On time', 'Hours logged'], people]
    : [['Task', 'Person', 'Project', 'Due', 'Status', 'Days late'], delayed];
  return (
    <Card className="overflow-hidden">
      <div className="flex flex-wrap justify-between gap-2 border-b border-border p-3">
        <Select className="w-48" aria-label="Report" value={kind} onValueChange={setKind} options={[{ value: 'productivity', label: 'Productivity' }, { value: 'delays', label: 'Delays' }]} />
        <Button variant="outline" disabled={!rows.length} onClick={() => downloadCsv(`${kind}.csv`, head, rows)}><Download />Export</Button>
      </div>
      {!rows.length ? <EmptyState title="Nothing to report" description="" /> : <Table head={head}>{rows.map((r, i) => <tr key={i}>{r.map((v, n) => <Td key={n}>{v}</Td>)}</tr>)}</Table>}
    </Card>
  );
}

/** People & Competency > Task Management > Dependencies & Workstreams. */
export function DependenciesScreen() {
  return <Loaded name="all" load={fetchAllWork}>{(d) => <Dependencies data={d} />}</Loaded>;
}

const TYPES = [{ value: 'FS', label: 'Finish to start' }, { value: 'SS', label: 'Start to start' }, { value: 'FF', label: 'Finish to finish' }, { value: 'SF', label: 'Start to finish' }];

function Dependencies({ data }: { data: Work }) {
  const run = useWorkRun();
  const [v, setV] = React.useState({ task_id: '0', depends_on_id: '0', type: 'FS', lag_days: '0' });
  const task = new Map(data.tasks.map((t) => [t.id, t]));
  const options = [{ value: '0', label: 'Choose a task' }, ...data.tasks.map((t) => ({ value: String(t.id), label: `${t.title} (${t.assignee})` }))];
  return (
    <Card className="overflow-hidden">
      <div className="flex flex-wrap items-center gap-2 border-b border-border p-3">
        <Select className="w-48" aria-label="Task" value={v.task_id} onValueChange={(task_id) => setV({ ...v, task_id })} options={options} />
        <span className="text-support text-text-secondary">waits for</span>
        <Select className="w-48" aria-label="Waits for" value={v.depends_on_id} onValueChange={(depends_on_id) => setV({ ...v, depends_on_id })} options={options} />
        <Select className="w-48" aria-label="Type" value={v.type} onValueChange={(type) => setV({ ...v, type })} options={TYPES} />
        <Input aria-label="Lag in days" type="number" className="w-24" value={v.lag_days} onChange={(e) => setV({ ...v, lag_days: e.target.value })} />
        <Button disabled={v.task_id === '0' || v.depends_on_id === '0'} onClick={async () => { if (await run(() => workPost('dependencies', { ...v, task_id: Number(v.task_id), depends_on_id: Number(v.depends_on_id), lag_days: Number(v.lag_days) }))) setV({ ...v, depends_on_id: '0' }); }}><Plus />Add</Button>
      </div>
      {!data.dependencies.length ? <EmptyState title="No dependencies" description="Say which task waits for which." /> : (
        <Table head={['Task', 'Waits for', 'Type', 'Lag', 'Status of what it waits for', 'Actions']}>
          {data.dependencies.map((d) => (
            <tr key={d.id}>
              <Td><span className="font-medium text-navy">{task.get(d.task_id)?.title ?? '-'}</span></Td><Td>{task.get(d.depends_on_id)?.title ?? '-'}</Td>
              <Td>{TYPES.find((t) => t.value === d.type)?.label}</Td><Td className="tabular">{d.lag_days} d</Td>
              <Td>{STATES.includes(task.get(d.depends_on_id)?.state ?? '') ? STATE_WORDS[task.get(d.depends_on_id)!.state] : '-'}</Td>
              <Td><Button variant="ghost" size="icon-sm" aria-label="Remove dependency" onClick={() => run(() => workDelete(`dependencies/${d.id}`))}><Trash2 /></Button></Td>
            </tr>
          ))}
        </Table>
      )}
    </Card>
  );
}

/** People & Competency > Task Management > Audit Log. */
export function WorkAuditScreen() {
  return <Loaded name="audit" load={fetchAudit}>{(rows) => <Audit rows={rows} />}</Loaded>;
}

function Audit({ rows }: { rows: Awaited<ReturnType<typeof fetchAudit>> }) {
  const [search, setSearch] = React.useState('');
  const shown = rows.filter((r) => `${r.user} ${r.description}`.toLowerCase().includes(search.trim().toLowerCase()));
  return (
    <Card className="overflow-hidden">
      <div className="flex flex-wrap gap-2 border-b border-border p-3">
        <div className="min-w-52 flex-1"><Input aria-label="Search the log" placeholder="Search" value={search} onChange={(e) => setSearch(e.target.value)} /></div>
        <Button variant="outline" disabled={!shown.length} onClick={() => downloadCsv('task-audit.csv', ['When', 'Who', 'What'], shown.map((r) => [r.created_at, r.user, r.description]))}><Download />Export</Button>
      </div>
      {!shown.length ? <EmptyState title="No entries" description="" /> : (
        <Table head={['When', 'Who', 'What']}>{shown.map((r) => <tr key={r.id}><Td className="whitespace-nowrap">{fmtDate(r.created_at)}</Td><Td>{r.user}</Td><Td>{r.description}</Td></tr>)}</Table>
      )}
    </Card>
  );
}
