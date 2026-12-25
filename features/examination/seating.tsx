'use client';
import * as React from 'react';
import { Printer, Shuffle } from 'lucide-react';
import { MetricCard } from '@/components/cards/cards';
import { PageHeader } from '@/components/layout/page-header';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Field } from '@/components/ui/field';
import { Select } from '@/components/ui/select';
import { fmtDate, MOCK_NOTICE, ROOMS, rngFor } from '@/lib/mock/gen';
import { toast } from '@/stores/toast-store';
import { cn } from '@/lib/utils';
import type { CustomProps } from '@/features/engine/types';

const PROGRAMS = [{ code: 'CSE', name: 'B.Tech Computer Science', tone: 'bg-primary-soft text-primary border-primary/30' }, { code: 'ME', name: 'B.Tech Mechanical', tone: 'bg-info/10 text-info-fg border-info/30' }, { code: 'ECE', name: 'B.Tech Electronics', tone: 'bg-warning/10 text-warning-fg border-warning/30' }];
const PATTERNS = ['Alternate programs', 'Roll number order'] as const;
const SESSIONS = ['2026-12-01 Morning, Operating Systems', '2026-12-03 Morning, Database Systems', '2026-12-05 Afternoon, Machine Learning'];
const ROWS = 6; const COLS = 8; const SEATS = ROWS * COLS;

interface Seat { n: number; prog?: typeof PROGRAMS[number]; roll?: string }

export function SeatingPlan({ label }: CustomProps) {
  const [session, setSession] = React.useState(SESSIONS[0]);
  const [room, setRoom] = React.useState<string>(ROOMS[0]);
  const [pattern, setPattern] = React.useState<(typeof PATTERNS)[number]>(PATTERNS[0]);
  const [shuffle, setShuffle] = React.useState(0);
  const [picked, setPicked] = React.useState<number | null>(null);

  const seats = React.useMemo<Seat[]>(() => {
    const r = rngFor(`seat|${session}|${room}|${shuffle}`);
    const counts = [r.int(14, 17), r.int(12, 15), r.int(10, 13)];
    const lists = PROGRAMS.map((p, pi) => Array.from({ length: counts[pi] }, (_, i) => ({ prog: p, roll: `${p.code}${String(1001 + i * (pi + 1) + pi * 40)}` })));
    let order: { prog: typeof PROGRAMS[number]; roll: string }[] = [];
    if (pattern === 'Roll number order') order = lists.flat();
    else { const max = Math.max(...lists.map((l) => l.length)); for (let i = 0; i < max; i++) lists.forEach((l) => { if (l[i]) order.push(l[i]); }); }
    const out: Seat[] = Array.from({ length: SEATS }, (_, i) => ({ n: i + 1 }));
    order.slice(0, SEATS).forEach((o, i) => { out[i] = { n: i + 1, prog: o.prog, roll: o.roll }; });
    return out;
  }, [session, room, pattern, shuffle]);

  const seated = seats.filter((s) => s.roll);
  const sel = picked ? seats[picked - 1] : null;

  return (
    <>
      <PageHeader title={label} description="Seat candidates from several programs in one hall. Alternate programs reduces copying between neighbours." actions={<div className="no-print flex gap-2"><Button variant="outline" onClick={() => { setShuffle((n) => n + 1); toast.info('Seating reshuffled', 'A new arrangement was generated (sample)'); }}><Shuffle />Reshuffle</Button><Button onClick={() => window.print()}><Printer />Print plan</Button></div>} />
      <Card className="no-print mb-4 p-4">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <Field label="Paper and session">{(a) => <Select {...a} value={session} onValueChange={setSession} options={SESSIONS.map((s) => ({ value: s, label: `${fmtDate(s.slice(0, 10))}${s.slice(10)}` }))} />}</Field>
          <Field label="Room">{(a) => <Select {...a} value={room} onValueChange={setRoom} options={ROOMS.map((v) => ({ value: v, label: v }))} />}</Field>
          <Field label="Seating pattern">{(a) => <Select {...a} value={pattern} onValueChange={(v) => setPattern(v as (typeof PATTERNS)[number])} options={PATTERNS.map((v) => ({ value: v, label: v }))} />}</Field>
        </div>
      </Card>
      <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <MetricCard label="Room capacity" value={String(SEATS)} hint={`${ROWS} rows of ${COLS} seats`} />
        <MetricCard label="Candidates seated" value={String(seated.length)} hint={`${SEATS - seated.length} seats empty`} />
        <MetricCard label="Programs mixed" value={String(PROGRAMS.length)} />
        <MetricCard label="Invigilators" value="3" hint="1 chief, 2 hall" />
      </div>
      <Card className="p-4">
        <div className="print-sheet">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div><h2 className="text-card-title text-navy">{room}</h2><p className="text-support text-text-secondary">{fmtDate(session.slice(0, 10))}{session.slice(10)}</p></div>
            <ul className="flex flex-wrap gap-3 text-support text-text-secondary">{PROGRAMS.map((p) => <li key={p.code} className="flex items-center gap-1.5"><span className={cn('size-3 rounded-[3px] border', p.tone)} aria-hidden />{p.code}: {p.name}</li>)}<li className="flex items-center gap-1.5"><span className="size-3 rounded-[3px] border border-dashed border-border" aria-hidden />Empty</li></ul>
          </div>
          <div className="mb-2 rounded-control bg-background py-1 text-center text-support font-medium text-text-secondary">Front of hall and invigilator desk</div>
          <div className="overflow-x-auto pb-1">
            <div role="group" aria-label={`Seating plan for ${room}`} className="grid min-w-[32.5rem] gap-1.5" style={{ gridTemplateColumns: `repeat(${COLS}, minmax(0, 1fr))` }}>
              {seats.map((s) => (
                <button key={s.n} type="button" onClick={() => setPicked(picked === s.n ? null : s.n)} aria-pressed={picked === s.n}
                  aria-label={s.roll ? `Seat ${s.n}, ${s.roll}, ${s.prog?.name}` : `Seat ${s.n}, empty`}
                  className={cn('flex h-14 flex-col items-center justify-center rounded-control border text-center transition-shadow', s.prog ? s.prog.tone : 'border-dashed border-border text-subtle', picked === s.n && 'ring-2 ring-primary')}>
                  <span className="text-[0.625rem] opacity-70">{s.n}</span>
                  <span className="tabular text-[0.75rem] font-semibold leading-tight">{s.roll ?? '-'}</span>
                </button>
              ))}
            </div>
          </div>
        </div>
        <p className="no-print mt-3 text-sm text-text-secondary" aria-live="polite">{sel ? (sel.roll ? `Seat ${sel.n}: ${sel.roll}, ${sel.prog?.name}` : `Seat ${sel.n} is empty`) : 'Select a seat to see who sits there.'}</p>
      </Card>
      <p className="mt-3 text-support text-subtle">{MOCK_NOTICE}</p>
    </>
  );
}
