'use client';
import * as React from 'react';
import { ChevronLeft, ChevronRight, Clock, MapPin } from 'lucide-react';
import { PageHeader } from '@/components/layout/page-header';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Field } from '@/components/ui/field';
import { Select } from '@/components/ui/select';
import { fmtDate, MOCK_NOTICE, ROOMS, rngFor } from '@/lib/mock/gen';
import { cn } from '@/lib/utils';
import type { CustomProps } from '@/features/engine/types';
import { PROGRAM_OPTIONS, SEM5_COURSES } from './shared';

interface ExamEvent { date: string; type: 'End-semester' | 'Mid-semester' | 'Practical'; program: string; course: string; session: string; room: string }
const iso = (y: number, m: number, d: number) => `${y}-${String(m + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
const TYPE_STYLE: Record<ExamEvent['type'], string> = { 'End-semester': 'bg-primary-soft text-primary', 'Mid-semester': 'bg-info/10 text-info-fg', Practical: 'bg-warning/10 text-warning-fg' };
const SESSIONS = ['10:00 am to 1:00 pm', '2:00 pm to 5:00 pm'];

function buildEvents(): ExamEvent[] {
  const r = rngFor('exam-calendar');
  const out: ExamEvent[] = [];
  const add = (y: number, m: number, from: number, to: number, type: ExamEvent['type']) => {
    for (let d = from; d <= to; d++) {
      const day = new Date(Date.UTC(y, m, d)).getUTCDay();
      if (day === 0) continue;
      const n = r.int(1, 2);
      for (let k = 0; k < n; k++) out.push({ date: iso(y, m, d), type, program: r.pick(PROGRAM_OPTIONS.slice(0, 4)), course: r.pick(SEM5_COURSES.slice(0, 5)).name, session: SESSIONS[k % 2], room: r.pick(ROOMS) });
    }
  };
  add(2026, 8, 14, 25, 'Mid-semester');
  add(2026, 10, 16, 21, 'Practical');
  add(2026, 11, 1, 19, 'End-semester');
  return out;
}

export function ExamCalendar({ label }: CustomProps) {
  const events = React.useMemo(buildEvents, []);
  const [cursor, setCursor] = React.useState({ y: 2026, m: 11 });
  const [program, setProgram] = React.useState('__all');
  const [picked, setPicked] = React.useState<string | null>(null);
  const shown = events.filter((e) => program === '__all' || e.program === program);
  const first = new Date(Date.UTC(cursor.y, cursor.m, 1));
  const lead = (first.getUTCDay() + 6) % 7;
  const days = new Date(Date.UTC(cursor.y, cursor.m + 1, 0)).getUTCDate();
  const cells = Array.from({ length: Math.ceil((lead + days) / 7) * 7 }, (_, i) => (i < lead || i >= lead + days ? null : i - lead + 1));
  const monthLabel = first.toLocaleDateString('en-GB', { month: 'long', year: 'numeric', timeZone: 'UTC' });
  const step = (n: number) => { setPicked(null); setCursor((c) => { const d = new Date(Date.UTC(c.y, c.m + n, 1)); return { y: d.getUTCFullYear(), m: d.getUTCMonth() }; }); };
  const monthEvents = shown.filter((e) => e.date.startsWith(`${cursor.y}-${String(cursor.m + 1).padStart(2, '0')}`));
  const listed = picked ? monthEvents.filter((e) => e.date === picked) : monthEvents;

  return (
    <>
      <PageHeader title={label} description="Mid-semester, practical and end-semester papers for the 2026-27 odd semester." />
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,1fr)_380px]">
        <Card className="p-4">
          <div className="mb-3 flex flex-wrap items-end justify-between gap-3">
            <div className="flex items-center gap-1">
              <Button variant="outline" size="icon-sm" aria-label="Previous month" onClick={() => step(-1)}><ChevronLeft /></Button>
              <h2 className="min-w-[9.375rem] text-center text-card-title text-navy" aria-live="polite">{monthLabel}</h2>
              <Button variant="outline" size="icon-sm" aria-label="Next month" onClick={() => step(1)}><ChevronRight /></Button>
            </div>
            <div className="w-56"><Field label="Program">{(a) => <Select {...a} value={program} onValueChange={(v) => { setProgram(v); setPicked(null); }} options={[{ value: '__all', label: 'All programs' }, ...PROGRAM_OPTIONS.slice(0, 4).map((p) => ({ value: p, label: p }))]} />}</Field></div>
          </div>
          <div className="grid grid-cols-7 gap-px overflow-hidden rounded-control border border-border bg-border text-center">
            {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((d) => <div key={d} className="bg-background py-1.5 text-support font-medium text-text-secondary">{d}</div>)}
            {cells.map((d, i) => {
              if (d === null) return <div key={i} className="min-h-[4rem] bg-background sm:min-h-[5.25rem]" />;
              const key = iso(cursor.y, cursor.m, d); const ev = shown.filter((e) => e.date === key);
              return (
                <button key={i} type="button" onClick={() => setPicked(picked === key ? null : key)} aria-pressed={picked === key} aria-label={`${fmtDate(key)}, ${ev.length} exams`}
                  className={cn('flex min-h-[4rem] flex-col items-start gap-0.5 bg-surface p-1 text-left transition-colors hover:bg-primary-soft/60 sm:min-h-[5.25rem] sm:p-1.5', picked === key && 'bg-primary-soft')}>
                  <span className="tabular text-support font-medium text-navy">{d}</span>
                  {ev.slice(0, 2).map((e, k) => <span key={k} className={cn('hidden w-full truncate rounded-[4px] px-1 text-[0.6875rem] sm:block', TYPE_STYLE[e.type])}>{e.course}</span>)}
                  {ev.length > 0 && <span className="text-[0.6875rem] text-text-secondary sm:hidden">{ev.length} exam{ev.length > 1 ? 's' : ''}</span>}
                  {ev.length > 2 && <span className="hidden text-[0.6875rem] text-text-secondary sm:block">+{ev.length - 2} more</span>}
                </button>
              );
            })}
          </div>
          <div className="mt-3 flex flex-wrap gap-3 text-support text-text-secondary">{(Object.keys(TYPE_STYLE) as ExamEvent['type'][]).map((t) => <span key={t} className="flex items-center gap-1.5"><span className={cn('size-3 rounded-[3px]', TYPE_STYLE[t])} aria-hidden />{t}</span>)}</div>
        </Card>
        <Card className="p-4">
          <div className="mb-2 flex items-center justify-between"><h2 className="text-card-title text-navy">{picked ? fmtDate(picked) : 'This month'}</h2><Badge variant="neutral">{listed.length} papers</Badge></div>
          {listed.length === 0 ? <p className="py-8 text-center text-sm text-text-secondary">No exams scheduled.</p> : (
            <ul className="max-h-[32.5rem] space-y-2 overflow-y-auto pr-1">
              {listed.map((e, i) => (
                <li key={i} className="rounded-control border border-border p-3">
                  <div className="flex items-start justify-between gap-2"><p className="text-sm font-medium">{e.course}</p><span className={cn('shrink-0 rounded-full px-2 py-0.5 text-support', TYPE_STYLE[e.type])}>{e.type}</span></div>
                  <p className="text-support text-text-secondary">{e.program}</p>
                  <p className="mt-1 flex flex-wrap items-center gap-x-3 text-support text-subtle"><span className="tabular">{fmtDate(e.date)}</span><span className="flex items-center gap-1"><Clock className="size-3" aria-hidden />{e.session}</span><span className="flex items-center gap-1"><MapPin className="size-3" aria-hidden />{e.room}</span></p>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
      <p className="mt-3 text-support text-subtle">{MOCK_NOTICE}</p>
    </>
  );
}
