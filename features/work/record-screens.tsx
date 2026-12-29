'use client';
import * as React from 'react';
import { Pencil, Plus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { fmtDate } from '@/lib/mock/gen';
import { fetchAllWork, fetchEvents, fetchProjects, workDelete, workSave, type CalendarEvent, type Projects, type Row, type Setting, type Work } from '@/services/work';
import { nice } from '@/features/talent/journey-dialog';
import { RecordForm, type FormField } from '@/features/talent/record-form';
import { RecordsCard } from '@/features/talent/records-card';
import { byId, Loaded, STATE_WORDS, STATES, today, useWorkRun } from './shared';

type Column = [string, (r: Row) => string, (r: Row) => string];
const col = (head: string, value: (r: Row) => string): Column => [head, value, value];
const text = (v: unknown) => (v === null || v === undefined || v === '' ? '-' : String(v));
const day = (v: unknown) => (v ? fmtDate(String(v)) : '-');
const choice = (values: string[]) => values.map((value) => ({ value, label: nice(value) }));
const yesNo = [{ value: '1', label: 'Yes' }, { value: '0', label: 'No' }];
const STATUSES = ['planning', 'active', 'on-hold', 'completed', 'cancelled'];

/** People & Competency > Task Management > Status Management, and Priority Management. */
export function StatusesScreen() {
  return <Loaded name="all" load={fetchAllWork}>{(d) => <Settings kind="statuses" rows={d.statuses} />}</Loaded>;
}
export function PrioritiesScreen() {
  return <Loaded name="all" load={fetchAllWork}>{(d) => <Settings kind="priorities" rows={d.priorities} />}</Loaded>;
}

function Settings({ kind, rows }: { kind: 'statuses' | 'priorities'; rows: Setting[] }) {
  const run = useWorkRun();
  const status = kind === 'statuses';
  const fields: FormField[] = [
    { key: 'name', label: 'Name', required: true },
    status ? { key: 'state', label: 'Behaves as', type: 'select', required: true, options: STATES.map((s) => ({ value: s, label: STATE_WORDS[s] })) } : { key: 'sla_hours', label: 'SLA (hours)', type: 'number' },
    { key: 'color', label: 'Colour (#rrggbb)' }, { key: 'sort_order', label: 'Sort order', type: 'number' }, { key: 'active', label: 'Active', type: 'select', options: yesNo },
  ];
  return (
    <RecordsCard one={status ? 'status' : 'priority'} rows={rows as unknown as Row[]} fields={fields} run={run} initial={{ active: 1, sort_order: 0 }}
      save={(id, body) => workSave(`settings/${kind}`, id, body)} remove={(id) => workDelete(`settings/${kind}/${id}`)}
      columns={[col('Name', (r) => String(r.name)), status ? col('Behaves as', (r) => STATE_WORDS[String(r.state)]) : col('SLA (hours)', (r) => text(r.sla_hours)),
        col('Sort order', (r) => text(r.sort_order)), col('Active', (r) => (Number(r.active) ? 'Yes' : 'No'))]} />
  );
}

/** People & Competency > Task Management > Projects & Workstreams. */
export function ProjectsScreen() {
  return <Loaded name="projects" load={fetchProjects}>{(p) => <Loaded name="all" load={fetchAllWork}>{(w) => <ProjectList data={p} work={w} />}</Loaded>}</Loaded>;
}

function ProjectList({ data, work }: { data: Projects; work: Work }) {
  const run = useWorkRun();
  const person = new Map(work.staff.map((s) => [s.id, s.name]));
  const project = new Map(data.projects.map((p) => [p.id, String(p.name)]));
  const tasks = (key: 'project_id' | 'workstream_id', id: number) => {
    const mine = work.tasks.filter((t) => t[key] === id);
    return `${mine.filter((t) => t.state === 'COMPLETED').length} of ${mine.length}`;
  };
  const dates: FormField[] = [{ key: 'start_date', label: 'Start date', type: 'date' }, { key: 'end_date', label: 'End date', type: 'date' }, { key: 'status', label: 'Status', type: 'select', options: choice(STATUSES) }];

  return (
    <Tabs defaultValue="projects">
      <TabsList><TabsTrigger value="projects">Projects</TabsTrigger><TabsTrigger value="workstreams">Workstreams</TabsTrigger></TabsList>
      <TabsContent value="projects">
        <RecordsCard one="project" rows={data.projects as unknown as Row[]} run={run} initial={{ status: 'planning', priority: 'medium', archived: 0 }}
          save={(id, body) => workSave('projects', id, body)} remove={(id) => workDelete(`projects/${id}`)}
          columns={[col('Project', (r) => String(r.name)), col('Manager', (r) => person.get(Number(r.manager_id)) ?? '-'), col('Priority', (r) => nice(r.priority)),
            col('Status', (r) => `${nice(r.status)}${Number(r.archived) ? ' (archived)' : ''}`), col('Ends', (r) => day(r.end_date)), col('Tasks done', (r) => tasks('project_id', r.id))]}
          actions={(r) => <Members project={data.projects.find((p) => p.id === r.id)!} work={work} />}
          fields={[{ key: 'name', label: 'Name', required: true }, { key: 'code', label: 'Code' }, { key: 'category', label: 'Category' },
            { key: 'sponsor_id', label: 'Sponsor', type: 'select', options: byId(work.staff) }, { key: 'manager_id', label: 'Manager', type: 'select', options: byId(work.staff) },
            { key: 'priority', label: 'Priority', type: 'select', options: choice(['low', 'medium', 'high', 'critical']) }, ...dates,
            { key: 'budget', label: 'Budget', type: 'number' }, { key: 'client', label: 'Client' }, { key: 'archived', label: 'Archived', type: 'select', options: yesNo },
            { key: 'summary', label: 'Summary', type: 'area', required: true }]} />
      </TabsContent>
      <TabsContent value="workstreams">
        <RecordsCard one="workstream" rows={data.workstreams} run={run} initial={{ status: 'planning' }} save={(id, body) => workSave('workstreams', id, body)} remove={(id) => workDelete(`workstreams/${id}`)}
          columns={[col('Workstream', (r) => String(r.name)), col('Project', (r) => project.get(Number(r.project_id)) ?? '-'), col('Owner', (r) => person.get(Number(r.owner_id)) ?? '-'), col('Status', (r) => nice(r.status)), col('Tasks done', (r) => tasks('workstream_id', r.id))]}
          fields={[{ key: 'project_id', label: 'Project', type: 'select', required: true, options: data.projects.map((p) => ({ value: String(p.id), label: String(p.name) })) }, { key: 'name', label: 'Name', required: true }, { key: 'code', label: 'Code' },
            { key: 'owner_id', label: 'Owner', type: 'select', options: byId(work.staff) }, ...dates, { key: 'purpose', label: 'Purpose', type: 'area' }]} />
      </TabsContent>
    </Tabs>
  );
}

/** The team of a project, ticked from the staff list. */
function Members({ project, work }: { project: Projects['projects'][number]; work: Work }) {
  const run = useWorkRun();
  const [open, setOpen] = React.useState(false);
  const save = (member_ids: number[]) => run(() => workSave('projects', project.id, { ...project, member_ids }));
  return (
    <>
      <Button variant="ghost" onClick={() => setOpen((o) => !o)}>Team ({project.member_ids.length})</Button>
      {open && (
        <div className="max-h-48 w-56 overflow-y-auto rounded-control border border-border p-2 text-left">
          {work.staff.map((s) => (
            <label key={s.id} className="flex items-center gap-2 py-0.5">
              <input type="checkbox" checked={project.member_ids.includes(s.id)} onChange={(e) => save(e.target.checked ? [...project.member_ids, s.id] : project.member_ids.filter((x) => x !== s.id))} />{s.name}
            </label>
          ))}
        </div>
      )}
    </>
  );
}

/** People & Competency > Task Management > Task Calendar. */
export function CalendarScreen() {
  return <Loaded name="events" load={fetchEvents}>{(d) => <Calendar {...d} />}</Loaded>;
}

/** The dates of an event inside one month, following its repeat rule. */
function datesIn(event: CalendarEvent, month: string): string[] {
  const [y, m] = month.split('-').map(Number);
  const days = new Date(y, m, 0).getDate();
  const start = new Date(`${event.event_date}T00:00:00`);
  const out: string[] = [];
  for (let d = 1; d <= days; d++) {
    const at = new Date(y, m - 1, d);
    const iso = `${month}-${String(d).padStart(2, '0')}`;
    if (iso < event.event_date) continue;
    const hit = event.repeats === 'daily' || (event.repeats === 'weekly' && at.getDay() === start.getDay()) || (event.repeats === 'monthly' && d === start.getDate())
      || (event.repeats === 'none' && iso <= (event.end_date ?? event.event_date));
    if (hit) out.push(iso);
  }
  return out;
}

function Calendar({ events, tasks }: { events: CalendarEvent[]; tasks: { id: number; title: string; due_date: string; state: string }[] }) {
  const run = useWorkRun();
  const [month, setMonth] = React.useState(today().slice(0, 7));
  const [edit, setEdit] = React.useState<CalendarEvent | 'new' | null>(null);
  const [y, m] = month.split('-').map(Number);
  const blanks = (new Date(y, m - 1, 1).getDay() + 6) % 7;
  const byDay = new Map<string, { key: string; label: string; event?: CalendarEvent }[]>();
  const put = (d: string, item: { key: string; label: string; event?: CalendarEvent }) => byDay.set(d, [...(byDay.get(d) ?? []), item]);
  events.forEach((e) => datesIn(e, month).forEach((d) => put(d, { key: `e${e.id}`, label: `${e.start_time ? `${e.start_time.slice(0, 5)} ` : ''}${e.title}`, event: e })));
  tasks.filter((t) => t.due_date.startsWith(month)).forEach((t) => put(t.due_date, { key: `t${t.id}`, label: `Due: ${t.title}` }));
  const shift = (by: number) => { const at = new Date(y, m - 1 + by, 1); setMonth(`${at.getFullYear()}-${String(at.getMonth() + 1).padStart(2, '0')}`); };
  const fields: FormField[] = [
    { key: 'title', label: 'Title', required: true }, { key: 'location', label: 'Location' }, { key: 'event_date', label: 'Date', type: 'date', required: true }, { key: 'end_date', label: 'End date', type: 'date' },
    { key: 'start_time', label: 'Start', type: 'time' }, { key: 'end_time', label: 'End', type: 'time' }, { key: 'private', label: 'Only me', type: 'select', options: yesNo },
    { key: 'repeats', label: 'Repeats', type: 'select', options: choice(['none', 'daily', 'weekly', 'monthly']) }, { key: 'description', label: 'Description', type: 'area' },
  ];

  return (
    <Card className="overflow-hidden">
      <div className="flex flex-wrap items-center gap-2 border-b border-border p-3">
        <Button variant="outline" onClick={() => shift(-1)}>Previous</Button>
        <span className="font-semibold text-navy">{new Date(y, m - 1, 1).toLocaleDateString('en-IN', { month: 'long', year: 'numeric' })}</span>
        <Button variant="outline" onClick={() => shift(1)}>Next</Button>
        <Button className="ml-auto" onClick={() => setEdit('new')}><Plus />New event</Button>
      </div>
      <div className="overflow-x-auto">
        <div className="grid min-w-[44rem] grid-cols-7 gap-px bg-border">
          {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((d) => <div key={d} className="bg-background p-2 text-support font-semibold text-text-secondary">{d}</div>)}
          {Array.from({ length: blanks }, (_, i) => <div key={`b${i}`} className="min-h-24 bg-background" />)}
          {Array.from({ length: new Date(y, m, 0).getDate() }, (_, i) => {
            const iso = `${month}-${String(i + 1).padStart(2, '0')}`;
            return (
              <div key={iso} className="min-h-24 bg-surface p-1.5">
                <p className={`text-support ${iso === today() ? 'font-bold text-primary' : 'text-text-secondary'}`}>{i + 1}</p>
                {(byDay.get(iso) ?? []).map((x) => x.event?.mine
                  ? <button key={x.key} type="button" className="flex w-full items-center gap-1 truncate text-left text-support text-primary hover:underline" onClick={() => setEdit(x.event!)}><Pencil className="size-3 shrink-0" aria-hidden />{x.label}</button>
                  : <p key={x.key} className="truncate text-support">{x.label}</p>)}
              </div>
            );
          })}
        </div>
      </div>
      {edit && <RecordForm title={edit === 'new' ? 'New event' : 'Edit event'} fields={fields} onClose={() => setEdit(null)}
        initial={edit === 'new' ? { event_date: today(), private: 1, repeats: 'none' } : { ...edit, start_time: edit.start_time?.slice(0, 5), end_time: edit.end_time?.slice(0, 5) }}
        onSave={(values) => run(async () => workSave('events', edit === 'new' ? null : edit.id, await values()))} />}
      {edit && edit !== 'new' && <div className="border-t border-border p-3"><Button variant="ghost" onClick={async () => { if (await run(() => workDelete(`events/${edit.id}`))) setEdit(null); }}>Delete this event</Button></div>}
    </Card>
  );
}
