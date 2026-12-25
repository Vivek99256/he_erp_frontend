'use client';
import * as React from 'react';
import { useQuery } from '@tanstack/react-query';
import { ChevronLeft, ChevronRight, ClipboardCheck, Plus } from 'lucide-react';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { ErrorState } from '@/components/ui/states';
import { RowActions } from '@/features/inventory/common';
import { fetchLessonPlans, type LessonPlanRow } from '@/services/lms';
import { useClassPick } from '../assess-common';
import { usePlanEditor } from '../planning-screens';

/** LMS + PAL > Curriculum Planning > Monthly Plan: the lesson plans of a month on a calendar. */

const pad = (n: number) => String(n).padStart(2, '0');
// Built from local parts: toISOString would move an Indian date to the day before.
const key = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const long = (v: string) => new Date(`${v}T00:00:00`).toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long' });
const tone = (r: LessonPlanRow) => (r.status === 'YES' ? 'bg-success/10 text-success-fg' : r.status === 'NO' ? 'bg-danger/10 text-danger-fg' : 'bg-primary-soft text-primary');
const state = (r: LessonPlanRow) => (r.status === 'YES' ? 'Taught' : r.status === 'NO' ? 'Not taught' : 'Planned');

export function MonthlyPlanScreen() {
  const { lk, ready, slots, openNew, openEdit, openRecord, askDelete, dialogs } = usePlanEditor();
  const pick = useClassPick();
  const [month, setMonth] = React.useState(() => new Date(new Date().getFullYear(), new Date().getMonth(), 1));
  const [day, setDay] = React.useState(() => key(new Date()));
  const from = key(month);
  const last = new Date(month.getFullYear(), month.getMonth() + 1, 0);
  const params = { from, to: key(last), standard_id: pick.standard, division_id: pick.division, subject_id: pick.subject };
  const q = useQuery({ queryKey: ['live', 'lms-lesson-plans', params], queryFn: () => fetchLessonPlans(params), enabled: ready });
  const rows = q.data ?? [];
  const byDay = new Map<string, LessonPlanRow[]>();
  rows.forEach((r) => { if (r.school_date) byDay.set(r.school_date, [...(byDay.get(r.school_date) ?? []), r]); });
  const blanks = (month.getDay() + 6) % 7; // the week starts on Monday
  const chosen = byDay.get(day) ?? [];
  const move = (by: number) => {
    const next = new Date(month.getFullYear(), month.getMonth() + by, 1);
    setMonth(next);
    setDay(key(next));
  };

  return (
    <div className="space-y-4">
      {ready && slots.length === 0 && <Alert variant="info">{lk?.admin ? 'You are viewing all teachers\u2019 plans. To plan a lesson yourself you need classes in the timetable.' : 'You have no classes in the timetable for this academic year, so there is nothing to plan yet.'}</Alert>}
      {pick.picker}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Button size="sm" variant="outline" aria-label="Previous month" onClick={() => move(-1)}><ChevronLeft aria-hidden className="h-4 w-4" /></Button>
          <h2 className="min-w-40 text-center font-semibold">{month.toLocaleDateString('en-IN', { month: 'long', year: 'numeric' })}</h2>
          <Button size="sm" variant="outline" aria-label="Next month" onClick={() => move(1)}><ChevronRight aria-hidden className="h-4 w-4" /></Button>
        </div>
        <p className="text-support text-subtle">{rows.length} planned · {rows.filter((r) => r.status === 'YES').length} taught · {rows.filter((r) => r.status === 'NO').length} not taught</p>
      </div>

      {q.error ? <Card><ErrorState description={(q.error as Error).message} onRetry={() => q.refetch()} /></Card> : (
        <Card className="overflow-x-auto p-2">
          <div className="grid min-w-[40rem] grid-cols-7 gap-1">
            {WEEKDAYS.map((w) => <div key={w} className="px-2 py-1 text-support font-medium text-subtle">{w}</div>)}
            {Array.from({ length: blanks }, (_, i) => <div key={`blank-${i}`} />)}
            {Array.from({ length: last.getDate() }, (_, i) => {
              const date = `${from.slice(0, 8)}${pad(i + 1)}`;
              const plans = byDay.get(date) ?? [];
              return (
                <button key={date} type="button" aria-pressed={date === day} aria-label={`${long(date)}, ${plans.length} lessons`} onClick={() => setDay(date)}
                  className={`flex min-h-24 flex-col items-stretch gap-1 rounded-control border p-1.5 text-left ${date === day ? 'border-primary ring-1 ring-primary' : 'border-border'}`}>
                  <span className={`text-support tabular-nums ${date === key(new Date()) ? 'font-bold text-primary' : 'text-subtle'}`}>{i + 1}</span>
                  {plans.slice(0, 3).map((r) => <span key={r.id} className={`truncate rounded px-1 text-[11px] ${tone(r)}`}>{r.title}</span>)}
                  {plans.length > 3 && <span className="text-[11px] text-subtle">+{plans.length - 3} more</span>}
                </button>
              );
            })}
          </div>
        </Card>
      )}

      <Card className="space-y-3 p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-semibold">{long(day)}</h3>
          <Button size="sm" disabled={slots.length === 0} onClick={() => openNew(day)}><Plus aria-hidden className="h-4 w-4" /> Plan a lesson</Button>
        </div>
        {chosen.length === 0 ? <p className="text-sm text-subtle">Nothing is planned for this day.</p> : (
          <ul className="divide-y divide-border">
            {chosen.map((r) => (
              <li key={r.id} className="flex flex-wrap items-start justify-between gap-2 py-2">
                <div className="min-w-0">
                  <p className="break-words font-medium">{r.title} <span className={`rounded px-1.5 text-[11px] ${tone(r)}`}>{state(r)}</span></p>
                  <p className="text-support text-subtle">{[r.standard, r.division, r.subject, lk?.admin ? r.teacher : null].filter(Boolean).join(' · ')}</p>
                  {r.description && <p className="break-words text-sm">{r.description}</p>}
                  {r.reason && <p className="break-words text-support text-subtle">Remarks: {r.reason}</p>}
                </div>
                {r.mine && (
                  <div className="whitespace-nowrap">
                    <Button size="sm" variant="ghost" aria-label="Record whether taught" onClick={() => openRecord(r)}><ClipboardCheck aria-hidden className="size-3.5" /></Button>
                    <RowActions noun="lesson plan" onEdit={() => openEdit(r)} onDelete={() => askDelete(r)} />
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}
      </Card>
      {dialogs}
    </div>
  );
}
