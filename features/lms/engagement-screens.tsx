'use client';
import * as React from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ExternalLink, Video } from 'lucide-react';
import { Alert } from '@/components/ui/alert';
import { Badge, StatusBadge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/states';
import { Field } from '@/components/ui/field';
import { Input, Textarea } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { Loading } from '@/features/hrms/shared';
import { FormDialog, Header, RowActions, run, TableCard, THEAD, th, today } from '@/features/inventory/common';
import { ConfirmDelete } from '@/features/transport/master-screen';
import { fmtDate, fmtInt } from '@/lib/mock/gen';
import {
  deleteRoom, fetchChapters, fetchCounselling, fetchNotifications, fetchPortfolio, fetchRooms, fetchTopics, giveFeedback, saveRoom,
  type PortfolioRow, type RoomRow,
} from '@/services/lms';
import { toast } from '@/stores/toast-store';
import { AcademicScopeSelects } from '@/components/filters/academic-scope-selects';
import { useAcademicLookups } from '@/hooks/use-academic-lookups';
import { useLive } from '@/hooks/use-live';
import { NONE, useLmsLookups, useTermScope } from './common';

const dash = (v: unknown) => (v === null || v === undefined || v === '' ? '-' : String(v));
const fmtTime = (t: string | null) => {
  if (!t) return '-';
  const [h, m] = t.split(':').map(Number);
  return `${h % 12 || 12}:${String(m).padStart(2, '0')} ${h < 12 ? 'am' : 'pm'}`;
};

/* ───────────── Virtual classroom ───────────── */
interface RForm {
  standard: string; subject: string; chapter: string; topic: string; name: string; description: string; date: string; from: string; to: string; recurring: 'Yes' | 'No'; url: string; password: string; active: 'Yes' | 'No'; sort: string;
}
const blankRoom: RForm = { standard: '', subject: '', chapter: '', topic: NONE, name: '', description: '', date: today(), from: '10:00', to: '11:00', recurring: 'No', url: '', password: '', active: 'Yes', sort: '0' };

function RoomDialog({ editing, onClose }: { editing: RoomRow | 'new' | null; onClose: () => void }) {
  const qc = useQueryClient();
  const { ready, lk } = useLmsLookups();
  const [form, setForm] = React.useState<RForm>(blankRoom);
  const [saving, setSaving] = React.useState(false);
  React.useEffect(() => {
    if (editing === null) return;
    if (editing === 'new') { setForm(blankRoom); return; }
    setForm({
      standard: String(editing.standard_id), subject: String(editing.subject_id), chapter: String(editing.chapter_id), topic: editing.topic_id ? String(editing.topic_id) : NONE, name: editing.room_name, description: editing.description ?? '',
      date: editing.event_date ?? today(), from: editing.from_time ?? '10:00', to: editing.to_time ?? '11:00', recurring: editing.recurring, url: editing.url, password: editing.password ?? '', active: editing.active ? 'Yes' : 'No', sort: String(editing.sort_order),
    });
  }, [editing]);
  const std = form.standard ? Number(form.standard) : undefined;
  const sub = form.subject ? Number(form.subject) : undefined;
  const chapters = useQuery({ queryKey: ['live', 'lms-chapters', std, sub], queryFn: () => fetchChapters({ standard_id: std, subject_id: sub }), enabled: ready && editing !== null && !!std && !!sub });
  const topics = useQuery({ queryKey: ['live', 'lms-topics', form.chapter], queryFn: () => fetchTopics({ chapter_id: Number(form.chapter) }), enabled: ready && editing !== null && !!form.chapter });
  const set = <K extends keyof RForm>(k: K, v: RForm[K]) => setForm((s) => ({ ...s, [k]: v }));
  const { standards: stdOptions } = useTermScope(lk);
  const subOptions = (lk?.subjects ?? []).filter((x) => String(x.standard_id) === form.standard).map((x) => ({ value: String(x.subject_id), label: x.name }));
  return (
    <FormDialog
      open={editing !== null} title={editing === 'new' ? 'Add virtual classroom' : 'Edit virtual classroom'} size="lg" onClose={onClose} saving={saving}
      onSubmit={async (e) => {
        e.preventDefault(); setSaving(true);
        const body = {
          standard_id: Number(form.standard), subject_id: Number(form.subject), chapter_id: Number(form.chapter), topic_id: form.topic !== NONE ? Number(form.topic) : null, room_name: form.name, description: form.description || null,
          event_date: form.date, from_time: form.from, to_time: form.to, recurring: form.recurring, url: form.url, password: form.password || null, status: form.active, notification: 'No', sort_order: Number(form.sort) || 0,
        };
        const ok = await run(() => saveRoom(editing && editing !== 'new' ? editing.id : null, body), qc, ['lms-rooms'], 'Saved');
        setSaving(false); if (ok) onClose();
      }}
    >
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Semester" required>{(a) => <Select {...a} value={form.standard || undefined} onValueChange={(v) => setForm((s) => ({ ...s, standard: v, subject: '', chapter: '', topic: NONE }))} options={stdOptions} placeholder="Choose a semester" />}</Field>
        <Field label="Subject" required>{(a) => <Select {...a} value={form.subject || undefined} disabled={!form.standard} onValueChange={(v) => setForm((s) => ({ ...s, subject: v, chapter: '', topic: NONE }))} options={subOptions} placeholder="Choose a subject" />}</Field>
        <Field label="Chapter" required>{(a) => <Select {...a} value={form.chapter || undefined} disabled={!form.subject} onValueChange={(v) => setForm((s) => ({ ...s, chapter: v, topic: NONE }))} options={(chapters.data ?? []).map((c) => ({ value: String(c.id), label: c.name }))} placeholder="Choose a chapter" />}</Field>
        <Field label="Topic">{(a) => <Select {...a} value={form.topic} disabled={!form.chapter} onValueChange={(v) => set('topic', v)} options={[{ value: NONE, label: 'Whole chapter' }, ...(topics.data ?? []).map((t) => ({ value: String(t.id), label: t.name }))]} />}</Field>
        <Field label="Room name" required className="sm:col-span-2">{(a) => <Input {...a} required maxLength={250} value={form.name} onChange={(e) => set('name', e.target.value)} />}</Field>
        <Field label="Date" required>{(a) => <Input {...a} type="date" required value={form.date} onChange={(e) => set('date', e.target.value)} />}</Field>
        <Field label="Repeats">{(a) => <Select {...a} value={form.recurring} onValueChange={(v) => set('recurring', v as 'Yes' | 'No')} options={[{ value: 'No', label: 'One time' }, { value: 'Yes', label: 'Repeats' }]} />}</Field>
        <Field label="From" required>{(a) => <Input {...a} type="time" required value={form.from} onChange={(e) => set('from', e.target.value)} />}</Field>
        <Field label="To" required>{(a) => <Input {...a} type="time" required value={form.to} onChange={(e) => set('to', e.target.value)} />}</Field>
        <Field label="Meeting link" required className="sm:col-span-2" helper="The full link, starting with https://">{(a) => <Input {...a} type="url" required maxLength={2000} value={form.url} onChange={(e) => set('url', e.target.value)} />}</Field>
        <Field label="Meeting password">{(a) => <Input {...a} maxLength={100} value={form.password} onChange={(e) => set('password', e.target.value)} />}</Field>
        <Field label="Show to students">{(a) => <Select {...a} value={form.active} onValueChange={(v) => set('active', v as 'Yes' | 'No')} options={[{ value: 'Yes', label: 'Yes' }, { value: 'No', label: 'No' }]} />}</Field>
        <Field label="Description" className="sm:col-span-2">{(a) => <Textarea {...a} rows={2} maxLength={5000} value={form.description} onChange={(e) => set('description', e.target.value)} />}</Field>
      </div>
    </FormDialog>
  );
}

export function VirtualClassroomScreen() {
  const qc = useQueryClient();
  const { ready, lk } = useLmsLookups();
  const [editing, setEditing] = React.useState<RoomRow | 'new' | null>(null);
  const [removing, setRemoving] = React.useState<RoomRow | null>(null);
  const { scope, setScope } = useTermScope(lk);
  const classes = useAcademicLookups().data?.standards ?? [];
  const params = { standard_id: scope.standardId ? Number(scope.standardId) : undefined };
  const q = useQuery({ queryKey: ['live', 'lms-rooms', params], queryFn: () => fetchRooms(params), enabled: ready });
  // a section without a semester is narrowed here
  const rooms = (q.data ?? []).filter((r) => !scope.gradeId || scope.standardId || classes.some((c) => c.id === r.standard_id && c.grade_id === Number(scope.gradeId)));
  return (
    <div className="space-y-4">
      <Header note="Online classes students join with a meeting link. Teachers see and manage only the classes they teach." label="Add virtual classroom" onAdd={() => setEditing('new')} />
      <div className="grid gap-3 sm:grid-cols-3"><AcademicScopeSelects value={scope} onChange={setScope} showDivision={false} allLabels={{ grade: 'All sections', standard: 'All semesters' }} /></div>
      <TableCard loading={!ready || q.isLoading} error={q.error as Error | null} onRetry={() => q.refetch()} empty={rooms.length === 0} emptyTitle="No virtual classrooms" emptyText="Add the first online class for a chapter or topic.">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm tabular" style={{ minWidth: '60rem' }}>
            <thead className={THEAD}><tr><th className={th}>Room</th><th className={th}>Class and subject</th><th className={th}>When</th><th className={th}>Teacher</th><th className={th}>Shown</th><th className={`${th} text-right`}>Actions</th></tr></thead>
            <tbody className="divide-y divide-border">
              {rooms.map((r) => (
                <tr key={r.id} className="hover:bg-background/60">
                  <td className="px-4 py-2.5"><span className="inline-flex items-center gap-1.5 font-medium text-navy"><Video className="size-3.5 text-text-secondary" />{r.room_name}</span><div className="line-clamp-1 text-support text-text-secondary">{dash(r.chapter)}{r.topic ? ` · ${r.topic}` : ''}</div></td>
                  <td className="px-4 py-2.5">{r.standard}<div className="text-support text-text-secondary">{dash(r.subject)}</div></td>
                  <td className="whitespace-nowrap px-4 py-2.5">{r.event_date ? fmtDate(r.event_date) : '-'}<div className="text-support text-text-secondary">{fmtTime(r.from_time)} to {fmtTime(r.to_time)}{r.recurring === 'Yes' ? ' · repeats' : ''}</div></td>
                  <td className="px-4 py-2.5">{dash(r.teacher)}</td>
                  <td className="px-4 py-2.5"><StatusBadge status={r.active ? 'Active' : 'Inactive'} /></td>
                  <td className="whitespace-nowrap px-4 py-2.5 text-right">
                    <a href={r.url} target="_blank" rel="noopener noreferrer" aria-label={`Open ${r.room_name} meeting link`} className="inline-flex h-8 items-center rounded-control px-2 hover:bg-background"><ExternalLink className="size-3.5" /></a>
                    <RowActions noun="virtual classroom" onEdit={() => setEditing(r)} onDelete={() => setRemoving(r)} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </TableCard>
      <RoomDialog editing={editing} onClose={() => setEditing(null)} />
      <ConfirmDelete open={!!removing} noun="virtual classroom" onClose={() => setRemoving(null)} onConfirm={async () => { if (removing) await run(() => deleteRoom(removing.id), qc, ['lms-rooms'], 'Deleted'); }} />
    </div>
  );
}

/* ───────────── Portfolio ───────────── */
export function PortfolioScreen() {
  const qc = useQueryClient();
  const { ready, lk } = useLmsLookups();
  const [type, setType] = React.useState(NONE);
  const [search, setSearch] = React.useState('');
  const [target, setTarget] = React.useState<PortfolioRow | null>(null);
  const [text, setText] = React.useState('');
  const [saving, setSaving] = React.useState(false);
  const { scope, setScope } = useTermScope(lk);
  const classes = useAcademicLookups().data?.standards ?? [];
  const params = { standard_id: scope.standardId ? Number(scope.standardId) : undefined, type: type !== NONE ? type : undefined, q: search || undefined };
  const q = useQuery({ queryKey: ['live', 'lms-portfolio', params], queryFn: () => fetchPortfolio(params), enabled: ready });
  // a section without a semester is narrowed here
  const items = (q.data ?? []).filter((r) => !scope.gradeId || scope.standardId || classes.some((c) => c.name === r.standard && c.grade_id === Number(scope.gradeId)));
  return (
    <div className="space-y-4">
      <p className="text-sm text-text-secondary">Work students add to their portfolio. Read it and leave feedback for the student.</p>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Field label="Search">{(a) => <Input {...a} value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Student or title" />}</Field>
        <AcademicScopeSelects value={scope} onChange={setScope} showDivision={false} allLabels={{ grade: 'All sections', standard: 'All semesters' }} />
        <Field label="Kind">{(a) => <Select {...a} value={type} onValueChange={setType} options={[{ value: NONE, label: 'All kinds' }, { value: 'coursewise', label: 'Course work' }, { value: 'personal', label: 'Personal' }]} />}</Field>
      </div>
      <TableCard loading={!ready || q.isLoading} error={q.error as Error | null} onRetry={() => q.refetch()} empty={items.length === 0} emptyTitle="No portfolio items" emptyText="Items students add to their portfolio appear here.">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm tabular" style={{ minWidth: '56rem' }}>
            <thead className={THEAD}><tr><th className={th}>Student</th><th className={th}>Portfolio item</th><th className={th}>Added</th><th className={th}>Feedback</th><th className={`${th} text-right`}>Actions</th></tr></thead>
            <tbody className="divide-y divide-border">
              {items.map((r) => (
                <tr key={r.id} className="hover:bg-background/60">
                  <td className="px-4 py-2.5"><span className="font-medium text-navy">{r.student}</span><div className="text-support text-text-secondary">{dash(r.standard)}{r.enrollment_no ? ` · ${r.enrollment_no}` : ''}</div></td>
                  <td className="max-w-sm px-4 py-2.5"><div className="line-clamp-1">{r.title}</div><div className="mt-0.5 flex items-center gap-2">{<Badge variant={r.type === 'personal' ? 'neutral' : 'info'}>{r.type === 'personal' ? 'Personal' : 'Course work'}</Badge>}{r.description && <span className="line-clamp-1 text-support text-text-secondary">{r.description}</span>}</div></td>
                  <td className="whitespace-nowrap px-4 py-2.5">{r.created_at ? fmtDate(r.created_at) : '-'}</td>
                  <td className="max-w-xs px-4 py-2.5">{r.feedback ? <><div className="line-clamp-2">{r.feedback}</div>{r.feedback_by && <div className="text-support text-text-secondary">by {r.feedback_by}</div>}</> : <span className="text-text-secondary">No feedback yet</span>}</td>
                  <td className="whitespace-nowrap px-4 py-2.5 text-right"><Button size="sm" variant="outline" onClick={() => { setText(r.feedback ?? ''); setTarget(r); }}>{r.feedback ? 'Edit feedback' : 'Give feedback'}</Button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </TableCard>
      <FormDialog
        open={!!target} title={target ? `Feedback for ${target.student}` : 'Feedback'} onClose={() => setTarget(null)} saving={saving}
        onSubmit={async (e) => {
          e.preventDefault(); if (!target) return; setSaving(true);
          const ok = await run(() => giveFeedback(target.id, text), qc, ['lms-portfolio'], 'Feedback saved');
          setSaving(false); if (ok) setTarget(null);
        }}
      >
        {target && <p className="text-sm text-text-secondary"><span className="font-medium text-navy">{target.title}</span></p>}
        <Field label="Feedback" required helper="Up to 250 characters.">{(a) => <Textarea {...a} rows={4} required maxLength={250} value={text} onChange={(e) => setText(e.target.value)} />}</Field>
      </FormDialog>
    </div>
  );
}

/* ───────────── Counselling ───────────── */
export function CounsellingScreen() {
  const { ready } = useLive();
  const q = useQuery({ queryKey: ['live', 'lms-counselling'], queryFn: fetchCounselling, enabled: ready });
  const d = q.data;
  return (
    <div className="space-y-4">
      <p className="text-sm text-text-secondary">Counselling courses and the assessments people have taken. Students take them from the student app.</p>
      <TableCard loading={!ready || q.isLoading} error={q.error as Error | null} onRetry={() => q.refetch()} empty={!d || d.courses.length === 0} emptyTitle="No counselling courses" emptyText="Counselling courses set up for your institute appear here.">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm tabular" style={{ minWidth: '40rem' }}>
            <thead className={THEAD}><tr><th className={th}>Course</th><th className={`${th} text-right`}>Questions</th><th className={`${th} text-right`}>Attempts</th><th className={`${th} text-right`}>People</th><th className={th}>Status</th></tr></thead>
            <tbody className="divide-y divide-border">
              {(d?.courses ?? []).map((c) => (
                <tr key={c.id} className="hover:bg-background/60">
                  <td className="px-4 py-2.5 font-medium text-navy">{c.title}</td>
                  <td className="px-4 py-2.5 text-right">{fmtInt(c.questions)}</td>
                  <td className="px-4 py-2.5 text-right">{fmtInt(c.attempts)}</td>
                  <td className="px-4 py-2.5 text-right">{fmtInt(c.people)}</td>
                  <td className="px-4 py-2.5"><StatusBadge status={c.active ? 'Active' : 'Inactive'} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </TableCard>
      {d && (
        <div className="space-y-2">
          <h2 className="text-base font-semibold text-navy">Recent attempts</h2>
          <Card className="overflow-hidden">
            {d.attempts.length === 0 ? <EmptyState title="No attempts yet" description="Assessments people take appear here, newest first." /> : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm tabular" style={{ minWidth: '40rem' }}>
                  <thead className={THEAD}><tr><th className={th}>Date</th><th className={th}>Person</th><th className={th}>Course</th><th className={th}>Result</th></tr></thead>
                  <tbody className="divide-y divide-border">
                    {d.attempts.map((a) => (
                      <tr key={a.id} className="hover:bg-background/60">
                        <td className="whitespace-nowrap px-4 py-2.5">{a.date ? fmtDate(a.date) : '-'}</td>
                        <td className="px-4 py-2.5">{dash(a.person)}</td>
                        <td className="px-4 py-2.5">{a.course}</td>
                        <td className="px-4 py-2.5">{a.right + a.wrong > 0 ? `${a.right} right, ${a.wrong} wrong · ${dash(a.marks)} marks` : dash(a.marks)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Card>
        </div>
      )}
    </div>
  );
}

/* ───────────── Communication: notifications ───────────── */

export function NotificationsScreen() {
  const { ready } = useLive();
  const [from, setFrom] = React.useState('');
  const [to, setTo] = React.useState('');
  const [search, setSearch] = React.useState('');
  const params = { from: from || undefined, to: to || undefined, q: search || undefined };
  const q = useQuery({ queryKey: ['live', 'lms-notifications', params], queryFn: () => fetchNotifications(params), enabled: ready });
  return (
    <div className="space-y-4">
      <p className="text-sm text-text-secondary">Notifications the app sent to students, newest first. Messaging and chat are not part of the old ERP, so this is the log of what was sent.</p>
      <div className="grid gap-3 sm:grid-cols-3">
        <Field label="Search">{(a) => <Input {...a} value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Student or message" />}</Field>
        <Field label="From">{(a) => <Input {...a} type="date" value={from} onChange={(e) => setFrom(e.target.value)} />}</Field>
        <Field label="To">{(a) => <Input {...a} type="date" min={from || undefined} value={to} onChange={(e) => setTo(e.target.value)} />}</Field>
      </div>
      {q.data?.meta.truncated && <Alert variant="info">Showing the latest 500 of {fmtInt(q.data.meta.total)} notifications. Narrow the dates or search to see others.</Alert>}
      <TableCard loading={!ready || q.isLoading} error={q.error as Error | null} onRetry={() => q.refetch()} empty={(q.data?.data ?? []).length === 0} emptyTitle="No notifications" emptyText="Notifications sent to students appear here.">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm tabular" style={{ minWidth: '50rem' }}>
            <thead className={THEAD}><tr><th className={th}>Date</th><th className={th}>Student</th><th className={th}>Message</th><th className={th}>Type</th><th className={th}>Status</th></tr></thead>
            <tbody className="divide-y divide-border">
              {(q.data?.data ?? []).map((r) => (
                <tr key={r.id} className="hover:bg-background/60">
                  <td className="whitespace-nowrap px-4 py-2.5">{r.date ? fmtDate(r.date) : '-'}</td>
                  <td className="px-4 py-2.5"><span className="font-medium text-navy">{r.student}</span>{r.enrollment_no && <div className="text-support text-text-secondary">{r.enrollment_no}</div>}</td>
                  <td className="max-w-md px-4 py-2.5"><div className="line-clamp-2">{r.message}</div></td>
                  <td className="px-4 py-2.5">{dash(r.type)}</td>
                  <td className="px-4 py-2.5"><StatusBadge status={r.read ? 'Read' : 'Not read'} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </TableCard>
    </div>
  );
}
