'use client';
import * as React from 'react';
import { useQuery } from '@tanstack/react-query';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { Field } from '@/components/ui/field';
import { Input, Textarea } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { fmtDate } from '@/lib/mock/gen';
import { fetchTask, workDelete, workPost, workSave, type Task, type Work } from '@/services/work';
import { Loading, PeoplePicker } from '@/features/competency/shared';
import { byId, STATE_WORDS, STATES, StateBadge, today, useWorkRun } from './shared';

export function TaskForm({ task, data, onClose }: { task: Task | null; data: Work; onClose: () => void }) {
  const run = useWorkRun();
  const [v, setV] = React.useState({
    title: task?.title ?? '', description: task?.description ?? '', start_date: task?.start_date ?? today(), due_date: task?.due_date ?? '', priority_id: String(task?.priority_id ?? 0),
    project_id: String(task?.project_id ?? 0), workstream_id: String(task?.workstream_id ?? 0), observer_id: String(task?.observer_id ?? 0), estimated_hours: task?.estimated_hours ?? '',
  });
  const [people, setPeople] = React.useState<number[]>(task ? [task.assignee_id] : []);
  const [picking, setPicking] = React.useState(false);
  const [busy, setBusy] = React.useState(false);
  const set = (patch: Partial<typeof v>) => setV((s) => ({ ...s, ...patch }));
  const id = (x: string) => (x === '0' ? null : Number(x));
  const save = async () => {
    setBusy(true);
    const ok = await run(() => workSave('tasks', task?.id ?? null, {
      ...v, title: v.title.trim(), due_date: v.due_date || null, estimated_hours: v.estimated_hours || null, description: v.description || null,
      priority_id: id(v.priority_id), project_id: id(v.project_id), workstream_id: id(v.workstream_id), observer_id: id(v.observer_id), assignee_ids: people,
    }));
    setBusy(false);
    if (ok) onClose();
  };
  const choose = (label: string, key: 'priority_id' | 'project_id' | 'workstream_id' | 'observer_id', rows: { id: number; name: string }[]) => (
    <Field label={label}>{(f) => <Select {...f} value={v[key]} onValueChange={(x) => set({ [key]: x })} options={[{ value: '0', label: 'Not set' }, ...byId(rows)]} />}</Field>
  );

  if (picking) {
    const departments = new Map(data.departments.map((d) => [d.id, d.name]));
    return <PeoplePicker title="Who does it" description="Each person chosen gets their own task." onClose={() => setPicking(false)}
      people={data.staff.map((s) => ({ id: s.id, name: s.name, employee_no: null, jobrole: null, department: departments.get(s.department_id ?? 0) ?? null }))}
      onSave={async (ids) => { setPeople(ids); setPicking(false); }} />;
  }
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent size="lg" title={task ? 'Edit task' : 'New task'} description="">
        <div className="max-h-[65vh] space-y-3 overflow-y-auto px-0.5">
          <Field label="Title" required>{(f) => <Input {...f} maxLength={191} value={v.title} onChange={(e) => set({ title: e.target.value })} />}</Field>
          <Field label="Description">{(f) => <Textarea {...f} rows={3} maxLength={5000} value={v.description} onChange={(e) => set({ description: e.target.value })} />}</Field>
          {!task && <Button variant="outline" onClick={() => setPicking(true)}>{people.length ? `${people.length} person(s) chosen` : 'Choose who does it'}</Button>}
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Start date" required>{(f) => <Input {...f} type="date" value={v.start_date} onChange={(e) => set({ start_date: e.target.value })} />}</Field>
            <Field label="Due date">{(f) => <Input {...f} type="date" value={v.due_date} onChange={(e) => set({ due_date: e.target.value })} />}</Field>
            {choose('Priority', 'priority_id', data.priorities.filter((p) => Number(p.active) || p.id === task?.priority_id))}
            <Field label="Estimated hours">{(f) => <Input {...f} type="number" min="0" value={v.estimated_hours} onChange={(e) => set({ estimated_hours: e.target.value })} />}</Field>
            {choose('Observer', 'observer_id', data.staff)}
            {choose('Project', 'project_id', data.projects)}
            {choose('Workstream', 'workstream_id', data.workstreams.filter((w) => v.project_id === '0' || String(w.project_id) === v.project_id))}
          </div>
        </div>
        <div className="flex justify-end gap-2 pt-3">
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button loading={busy} disabled={!v.title.trim() || !v.start_date || (!task && !people.length)} onClick={save}>Save task</Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

export function TaskSheet({ task, data, onEdit, onClose }: { task: Task; data: Work; onEdit: () => void; onClose: () => void }) {
  const q = useQuery({ queryKey: ['live', 'work', 'task', task.id], queryFn: () => fetchTask(task.id) });
  const run = useWorkRun();
  const [comment, setComment] = React.useState('');
  const [time, setTime] = React.useState({ work_date: today(), hours: '', note: '' });
  const [extension, setExtension] = React.useState({ requested_date: '', reason: '' });
  const [note, setNote] = React.useState('');
  const giver = data.me === task.created_by;
  const doer = data.me === task.assignee_id;
  const reviewer = (giver || data.me === task.observer_id) && !doer;
  const involved = giver || doer || data.me === task.observer_id;
  const custom = data.statuses.filter((s) => Number(s.active));
  const head = (text: string) => <h3 className="pt-2 font-semibold text-navy">{text}</h3>;

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent size="lg" title={task.title} description={`${task.creator} → ${task.assignee}${task.due_date ? ` · due ${fmtDate(task.due_date)}` : ''}`}>
        <div className="max-h-[65vh] space-y-2 overflow-y-auto px-0.5">
          <StateBadge task={task} data={data} />
          {task.description && <p className="whitespace-pre-wrap">{task.description}</p>}
          {task.approval_note && <p className="text-support text-text-secondary">Note: {task.approval_note}</p>}
          <div className="flex flex-wrap items-center gap-2">
            {(giver || doer) && <Select className="w-48" aria-label="Change status" value={task.status_id ? `c:${task.status_id}` : `s:${task.state}`}
              onValueChange={(x) => run(() => workPost(`tasks/${task.id}/status`, x.startsWith('c:') ? { status_id: Number(x.slice(2)) } : { state: x.slice(2) }))}
              options={[...STATES.map((s) => ({ value: `s:${s}`, label: STATE_WORDS[s] })), ...custom.map((s) => ({ value: `c:${s.id}`, label: s.name }))]} />}
            {giver && <><Button variant="outline" onClick={onEdit}>Edit</Button><Button variant="ghost" onClick={async () => { if (await run(() => workDelete(`tasks/${task.id}`))) onClose(); }}>Delete</Button></>}
          </div>
          {reviewer && task.approval === 'pending' && (
            <div className="flex flex-wrap gap-2">
              <Button onClick={() => run(() => workPost(`tasks/${task.id}/review`, { action: 'approve' }))}>Approve</Button>
              <Input aria-label="Why it is sent back" placeholder="Why it is sent back" value={note} onChange={(e) => setNote(e.target.value)} />
              <Button variant="outline" disabled={!note.trim()} onClick={() => run(() => workPost(`tasks/${task.id}/review`, { action: 'send_back', note }))}>Send back</Button>
            </div>
          )}
          {!q.data ? <Loading /> : <>
            {q.data.subtasks.length > 0 && <>{head('Subtasks')}{q.data.subtasks.map((s) => <p key={s.id}>{s.title} <span className="text-support text-text-secondary">· {STATE_WORDS[s.state]}</span></p>)}</>}
            {head('Comments')}
            {q.data.comments.map((c) => <p key={c.id}><span className="font-medium">{c.name}:</span> {c.body}</p>)}
            {involved && <div className="flex gap-2"><Input aria-label="Comment" placeholder="Write a comment" value={comment} maxLength={2000} onChange={(e) => setComment(e.target.value)} />
              <Button variant="outline" disabled={!comment.trim()} onClick={async () => { if (await run(() => workPost(`tasks/${task.id}/comments`, { body: comment.trim() }))) setComment(''); }}>Post</Button></div>}
            {head(`Time (${q.data.time.reduce((n, t) => n + Number(t.hours), 0)} h)`)}
            {q.data.time.map((t) => <p key={t.id} className="text-support">{fmtDate(t.work_date)} · {t.name} · {Number(t.hours)} h {t.note}</p>)}
            {involved && <div className="flex flex-wrap gap-2">
              <Input aria-label="Date worked" type="date" className="w-40" value={time.work_date} onChange={(e) => setTime({ ...time, work_date: e.target.value })} />
              <Input aria-label="Hours" type="number" min="0.25" step="0.25" placeholder="Hours" className="w-24" value={time.hours} onChange={(e) => setTime({ ...time, hours: e.target.value })} />
              <Input aria-label="Time note" placeholder="Note" value={time.note} onChange={(e) => setTime({ ...time, note: e.target.value })} />
              <Button variant="outline" disabled={!Number(time.hours)} onClick={async () => { if (await run(() => workPost(`tasks/${task.id}/time`, time))) setTime({ ...time, hours: '', note: '' }); }}>Log</Button>
            </div>}
            {head('Due date requests')}
            {q.data.extensions.map((x) => (
              <div key={x.id} className="flex flex-wrap items-center gap-2 text-support">
                <span className="mr-auto">{x.name}: {fmtDate(x.requested_date)} · {x.reason} · {x.status}{x.remarks ? ` (${x.remarks})` : ''}</span>
                {giver && x.status === 'pending' && <><Button variant="outline" onClick={() => run(() => workPost(`extensions/${x.id}/decision`, { action: 'approve' }))}>Approve</Button><Button variant="ghost" onClick={() => run(() => workPost(`extensions/${x.id}/decision`, { action: 'reject' }))}>Reject</Button></>}
              </div>
            ))}
            {doer && !giver && task.state !== 'COMPLETED' && <div className="flex flex-wrap gap-2">
              <Input aria-label="New due date" type="date" className="w-40" value={extension.requested_date} onChange={(e) => setExtension({ ...extension, requested_date: e.target.value })} />
              <Input aria-label="Reason" placeholder="Reason" value={extension.reason} onChange={(e) => setExtension({ ...extension, reason: e.target.value })} />
              <Button variant="outline" disabled={!extension.requested_date || !extension.reason.trim()} onClick={async () => { if (await run(() => workPost(`tasks/${task.id}/extensions`, extension))) setExtension({ requested_date: '', reason: '' }); }}>Ask for more time</Button>
            </div>}
          </>}
        </div>
      </DialogContent>
    </Dialog>
  );
}
