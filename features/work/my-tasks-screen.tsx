'use client';
import * as React from 'react';
import { Download, Plus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { EmptyState } from '@/components/ui/states';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { fmtDate } from '@/lib/mock/gen';
import { fetchMyWork, type Task, type Work } from '@/services/work';
import { downloadCsv } from '@/features/competency/csv';
import { Table, Td } from '@/features/competency/shared';
import { Loaded, StateBadge, stateWords, today } from './shared';
import { TaskForm, TaskSheet } from './task-dialogs';

const VIEWS: [string, string, (t: Task, me: number) => boolean][] = [
  ['all', 'All', () => true],
  ['today', 'Today', (t) => t.state !== 'COMPLETED' && t.start_date <= today() && (!t.due_date || t.due_date <= today())],
  ['upcoming', 'Upcoming', (t) => t.state !== 'COMPLETED' && !!t.due_date && t.due_date > today()],
  ['recent', 'Recent', (t) => t.state === 'COMPLETED'],
  ['given', 'Given by me', (t, me) => t.created_by === me && t.assignee_id !== me],
];

/** People & Competency > Task Management > My Tasks. */
export function MyTasksScreen() {
  return <Loaded name="mine" load={fetchMyWork}>{(d) => <Mine data={d} />}</Loaded>;
}

function Mine({ data }: { data: Work }) {
  const [view, setView] = React.useState('all');
  const [search, setSearch] = React.useState('');
  const [edit, setEdit] = React.useState<Task | 'new' | null>(null);
  const [open, setOpen] = React.useState<number | null>(null);
  const test = VIEWS.find(([k]) => k === view)![2];
  const rows = data.tasks.filter((t) => test(t, data.me) && `${t.title} ${t.assignee} ${t.creator}`.toLowerCase().includes(search.trim().toLowerCase()));
  const priority = new Map(data.priorities.map((p) => [p.id, p.name]));
  const shown = data.tasks.find((t) => t.id === open);

  return (
    <div className="space-y-3">
      <Tabs value={view} onValueChange={setView}><TabsList>{VIEWS.map(([k, label, t]) => <TabsTrigger key={k} value={k}>{label} ({data.tasks.filter((x) => t(x, data.me)).length})</TabsTrigger>)}</TabsList></Tabs>
      <Card className="overflow-hidden">
        <div className="flex flex-wrap items-center gap-2 border-b border-border p-3">
          <div className="min-w-52 flex-1"><Input aria-label="Search tasks" placeholder="Search tasks" value={search} onChange={(e) => setSearch(e.target.value)} /></div>
          <Button variant="outline" disabled={!rows.length} onClick={() => downloadCsv('tasks.csv', ['Task', 'Assigned by', 'Assigned to', 'Start', 'Due', 'Priority', 'Status'],
            rows.map((t) => [t.title, t.creator, t.assignee, t.start_date, t.due_date, priority.get(t.priority_id ?? 0), stateWords(t, data)]))}><Download />Export</Button>
          <Button onClick={() => setEdit('new')}><Plus />New task</Button>
        </div>
        {!rows.length ? <EmptyState title="No tasks" description="" /> : (
          <Table head={['Task', 'Assigned by', 'Assigned to', 'Start', 'Due', 'Priority', 'Status']}>
            {rows.slice(0, 500).map((t) => (
              <tr key={t.id}>
                <Td><button type="button" className="text-left font-medium text-primary hover:underline" onClick={() => setOpen(t.id)}>{t.title}</button>{t.project && <span className="block text-support text-text-secondary">{t.project}</span>}</Td>
                <Td>{t.creator}</Td><Td>{t.assignee}</Td><Td className="whitespace-nowrap">{fmtDate(t.start_date)}</Td><Td className="whitespace-nowrap">{t.due_date ? fmtDate(t.due_date) : '-'}</Td>
                <Td>{priority.get(t.priority_id ?? 0) ?? '-'}</Td><Td><StateBadge task={t} data={data} /></Td>
              </tr>
            ))}
          </Table>
        )}
      </Card>
      {shown && !edit && <TaskSheet task={shown} data={data} onClose={() => setOpen(null)} onEdit={() => setEdit(shown)} />}
      {edit && <TaskForm task={edit === 'new' ? null : edit} data={data} onClose={() => setEdit(null)} />}
    </div>
  );
}
