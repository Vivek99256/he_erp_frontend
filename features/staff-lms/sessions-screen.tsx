'use client';
import * as React from 'react';
import { useQuery } from '@tanstack/react-query';
import { Download, ExternalLink, Pencil, Plus, Trash2, Users } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { ConfirmDialog, Dialog, DialogContent } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { EmptyState } from '@/components/ui/states';
import { fetchAttendees, fetchSessions, lmsDelete, lmsPost, lmsSave, type Named, type Session } from '@/services/staff-lms';
import { downloadCsv } from '@/features/competency/csv';
import { Loading, Table, Td } from '@/features/competency/shared';
import { nice } from '@/features/talent/journey-dialog';
import { RecordForm, type FormField } from '@/features/talent/record-form';
import { byId, day, Loaded, Tiles, useLmsRun } from './shared';

/** People & Competency > LMS > Sessions & Calendar. */
export function SessionsScreen() {
  return <Loaded name="sessions" load={fetchSessions}>{(d) => <Sessions {...d} />}</Loaded>;
}

const today = () => new Date().toLocaleDateString('en-CA');

function Sessions({ sessions, courses, trainers }: { sessions: Session[]; courses: { id: number; title: string }[]; trainers: Named[] }) {
  const run = useLmsRun();
  const [search, setSearch] = React.useState('');
  const [edit, setEdit] = React.useState<Session | 'new' | null>(null);
  const [open, setOpen] = React.useState<Session | null>(null);
  const [gone, setGone] = React.useState<Session | null>(null);
  const upcoming = sessions.filter((s) => s.event_date >= today());
  const full = (s: Session) => !!s.seats && s.registered >= s.seats;
  const rows = sessions.filter((s) => `${s.name} ${s.trainer_name ?? ''} ${s.venue ?? ''}`.toLowerCase().includes(search.trim().toLowerCase()));
  const fields: FormField[] = [
    { key: 'name', label: 'Session name', required: true }, { key: 'event_date', label: 'Date', type: 'date', required: true },
    { key: 'from_time', label: 'Start', type: 'time', required: true }, { key: 'to_time', label: 'End', type: 'time', required: true },
    { key: 'format', label: 'Format', type: 'select', required: true, options: [{ value: 'virtual', label: 'Virtual' }, { value: 'classroom', label: 'Classroom' }] },
    { key: 'seats', label: 'Seats (blank = unlimited)', type: 'number' },
    { key: 'course_id', label: 'Part of course', type: 'select', options: byId(courses) }, { key: 'trainer_id', label: 'Trainer', type: 'select', options: byId(trainers) },
    { key: 'url', label: 'Join link (https://…)' }, { key: 'venue', label: 'Venue' },
    { key: 'description', label: 'Description', type: 'area' }, { key: 'joining_notes', label: 'Joining notes', type: 'area' },
  ];

  return (
    <div className="space-y-4">
      <Tiles items={[['Upcoming sessions', upcoming.length], ['Total registrations', sessions.reduce((n, s) => n + s.registered, 0)], ['Open sessions', upcoming.filter((s) => !full(s)).length], ['Full sessions', upcoming.filter(full).length]]} />
      <Card className="overflow-hidden">
        <div className="flex flex-wrap items-center gap-2 border-b border-border p-3">
          <div className="min-w-52 flex-1"><Input aria-label="Search sessions, trainers, venues" placeholder="Search sessions, trainers, venues" value={search} onChange={(e) => setSearch(e.target.value)} /></div>
          <Button variant="outline" disabled={!rows.length} onClick={() => downloadCsv('sessions.csv', ['Session', 'Trainer', 'Date', 'Start', 'End', 'Registered', 'Seats'], rows.map((s) => [s.name, s.trainer_name as string, s.event_date, s.from_time, s.to_time, String(s.registered), String(s.seats ?? '')]))}><Download />Export</Button>
          <Button onClick={() => setEdit('new')}><Plus />New session</Button>
        </div>
        {!rows.length ? <EmptyState title="No sessions" description="Schedule a classroom or virtual session." /> : (
          <Table head={['Session', 'Trainer', 'When', 'Seats', 'Status', 'Actions']}>
            {rows.map((s) => {
              const over = s.event_date < today();
              return (
                <tr key={s.id}>
                  <Td><span className="font-medium text-navy">{s.name}</span><span className="block text-support text-text-secondary">{[nice(s.format), s.venue, s.course].filter(Boolean).join(' · ')}</span></Td>
                  <Td>{s.trainer_name ?? '-'}</Td>
                  <Td className="whitespace-nowrap">{day(s.event_date)}<span className="block text-support text-text-secondary">{s.from_time.slice(0, 5)} – {s.to_time.slice(0, 5)}</span></Td>
                  <Td className="tabular">{s.registered}{s.seats ? ` of ${s.seats}` : ''}</Td>
                  <Td><Badge variant={over ? 'neutral' : full(s) ? 'warning' : 'success'}>{over ? 'Closed' : full(s) ? 'Full' : 'Open'}</Badge></Td>
                  <Td className="whitespace-nowrap">
                    {s.mine === 'registered' ? <Button variant="ghost" onClick={() => run(() => lmsDelete(`sessions/${s.id}/register`))}>Cancel my seat</Button>
                      : (!s.mine || s.mine === 'cancelled') && !over && !full(s) ? <Button variant="ghost" onClick={() => run(() => lmsPost(`sessions/${s.id}/register`))}>Register</Button> : null}
                    {s.mine === 'registered' && s.url && <a className="inline-flex items-center gap-1 px-2 text-primary hover:underline" href={String(s.url)} target="_blank" rel="noopener noreferrer">Join <ExternalLink className="size-4" aria-hidden /></a>}
                    <Button variant="ghost" size="icon-sm" aria-label={`Attendees of ${s.name}`} onClick={() => setOpen(s)}><Users /></Button>
                    <Button variant="ghost" size="icon-sm" aria-label={`Edit ${s.name}`} onClick={() => setEdit(s)}><Pencil /></Button>
                    <Button variant="ghost" size="icon-sm" aria-label={`Delete ${s.name}`} onClick={() => setGone(s)}><Trash2 /></Button>
                  </Td>
                </tr>
              );
            })}
          </Table>
        )}
      </Card>
      {edit && <RecordForm title={edit === 'new' ? 'New session' : 'Edit session'} fields={fields}
        initial={edit === 'new' ? { format: 'classroom' } : { ...edit, from_time: edit.from_time.slice(0, 5), to_time: edit.to_time.slice(0, 5) }}
        onClose={() => setEdit(null)} onSave={(values) => run(async () => lmsSave('sessions', edit === 'new' ? null : edit.id, await values()))} />}
      {open && <Attendees session={open} onClose={() => setOpen(null)} />}
      <ConfirmDialog open={!!gone} onOpenChange={(o) => !o && setGone(null)} destructive title="Delete this session?" description={gone?.name ?? ''} confirmLabel="Delete"
        onConfirm={async () => { if (gone && await run(() => lmsDelete(`sessions/${gone.id}`))) setGone(null); }} />
    </div>
  );
}

function Attendees({ session, onClose }: { session: Session; onClose: () => void }) {
  const q = useQuery({ queryKey: ['live', 'staff-lms', 'attendees', session.id], queryFn: () => fetchAttendees(session.id) });
  const run = useLmsRun();
  const mark = (user_ids: number[], status: string) => run(() => lmsPost(`sessions/${session.id}/attendance`, { user_ids, status }));
  const open = session.event_date <= today();

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent size="lg" title={`Attendees: ${session.name}`} description={open ? 'Mark who came.' : 'Attendance can be marked from the day of the session.'}>
        {!q.data ? <Loading /> : !q.data.length ? <EmptyState title="Nobody has registered" description="" /> : (
          <div className="max-h-[60vh] space-y-2 overflow-y-auto">
            {open && <Button variant="outline" onClick={() => mark(q.data!.map((a) => a.user_id), 'attended')}>Mark all attended</Button>}
            {q.data.map((a) => (
              <div key={a.user_id} className="flex items-center gap-2 border-b border-border py-1.5">
                <span className="mr-auto">{a.name}</span><Badge variant={a.status === 'attended' ? 'success' : a.status === 'no-show' ? 'danger' : 'neutral'}>{nice(a.status)}</Badge>
                {open && <><Button variant="ghost" onClick={() => mark([a.user_id], 'attended')}>Attended</Button><Button variant="ghost" onClick={() => mark([a.user_id], 'no-show')}>No-show</Button></>}
              </div>
            ))}
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
