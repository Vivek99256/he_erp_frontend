'use client';
import { Card } from '@/components/ui/card';
import { fetchLearning, type Learning } from '@/services/staff-lms';
import { day, Loaded, Tiles } from './shared';

/** People & Competency > LMS > Overview: the signed-in person's learning at a glance. */
export function OverviewScreen() {
  return <Loaded name="learn" load={fetchLearning}>{(d) => <Overview data={d} />}</Loaded>;
}

function Overview({ data }: { data: Learning }) {
  const count = (status: string) => data.courses.filter((c) => c.status === status).length;
  const deadlines = data.courses.filter((c) => c.status !== 'completed' && c.due_date).sort((a, b) => String(a.due_date).localeCompare(String(b.due_date)));
  const list = (title: string, empty: string, rows: { key: number; main: string; side: string }[]) => (
    <Card className="p-4">
      <h2 className="font-semibold text-navy">{title}</h2>
      {!rows.length ? <p className="pt-2 text-support text-text-secondary">{empty}</p>
        : <ul className="divide-y divide-border">{rows.map((r) => <li key={r.key} className="flex justify-between gap-3 py-2"><span>{r.main}</span><span className="text-support text-text-secondary">{r.side}</span></li>)}</ul>}
    </Card>
  );

  return (
    <div className="space-y-4">
      <Tiles items={[['Courses assigned', data.courses.length], ['Completed courses', count('completed')], ['In progress', count('in-progress')], ['Not started', count('enrolled')],
        ['Overdue', data.courses.filter((c) => c.overdue).length], ['Upcoming sessions', data.sessions.length], ['Certificates', data.certificates.length],
        ['Learning hours', Math.round(data.courses.filter((c) => c.status === 'completed').reduce((n, c) => n + Number(c.duration_minutes ?? 0), 0) / 60)]]} />
      <div className="grid gap-4 lg:grid-cols-3">
        {list('Upcoming deadlines', 'Nothing is due.', deadlines.map((c) => ({ key: c.id, main: c.course, side: `${day(c.due_date)}${c.overdue ? ' · overdue' : ''}` })))}
        {list('Upcoming sessions', 'You have not registered for any.', data.sessions.map((s) => ({ key: s.id, main: s.name, side: `${day(s.event_date)} ${s.from_time.slice(0, 5)}` })))}
        {list('Achievements', 'Certificates you earn show here.', data.certificates.map((c) => ({ key: c.id, main: c.course, side: day(c.issued_at) })))}
      </div>
    </div>
  );
}
