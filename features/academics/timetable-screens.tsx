'use client';
import * as React from 'react';
import Link from 'next/link';
import { CalendarClock, Download, Eye, Plus, Printer, Send, Wand2 } from 'lucide-react';
import { PageHeader } from '@/components/layout/page-header';
import { MetricCard } from '@/components/cards/cards';
import { Alert } from '@/components/ui/alert';
import { Badge, StatusBadge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Checkbox, OptionLabel, Switch } from '@/components/ui/checkbox';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { Field } from '@/components/ui/field';
import { Progress } from '@/components/ui/progress';
import { Select } from '@/components/ui/select';
import { toast } from '@/stores/toast-store';
import { cn } from '@/lib/utils';
import { MOCK_NOTICE, SUBJECTS, facultyName, rngFor } from '@/lib/mock/gen';
import type { CustomProps } from '@/features/engine/types';
import { DIV_LIST, PERIODS, PROGRAM_LIST, ROOM_LIST, SEM_LIST, WEEKDAYS, WEEKDAY_SHORT, makeWeek, opts, type Slot } from './data';

type Week = Record<string, Record<string, Slot | null>>;
const FACULTY = Array.from({ length: 8 }, (_, i) => facultyName(rngFor(`tt-faculty|${i}`)));

/** Weekly timetable grid (periods x days). mode 'class' is editable; mode 'faculty' shows where a teacher is teaching. */
function TimetableGrid({ mode, label }: { mode: 'class' | 'faculty'; label: string }) {
  const [program, setProgram] = React.useState<string>(PROGRAM_LIST[0]);
  const [sem, setSem] = React.useState('5');
  const [div, setDiv] = React.useState('A');
  const [faculty, setFaculty] = React.useState(FACULTY[0]);
  const key = mode === 'class' ? `${program}|${sem}|${div}` : `faculty|${faculty}`;
  const base = React.useMemo<Week>(() => {
    const w = makeWeek(key, mode === 'class' ? 0.9 : 0.62);
    if (mode === 'faculty') {
      const r = rngFor(`fac-classes|${key}`);
      for (const d of WEEKDAY_SHORT) for (const p of Object.keys(w[d])) { const s = w[d][p]; if (s) s.faculty = `${r.pick(['B.Tech CSE', 'B.Tech Mech', 'BBA', 'MBA'])} - Sem ${r.pick(['3', '5', '7'])} ${r.pick(DIV_LIST)}`; }
    }
    return w;
  }, [key, mode]);
  const [week, setWeek] = React.useState<Week>(base);
  React.useEffect(() => setWeek(base), [base]);
  const [edit, setEdit] = React.useState<{ day: string; period: string } | null>(null);
  const [draft, setDraft] = React.useState<Slot>({ subject: SUBJECTS[0], faculty: FACULTY[0], room: ROOM_LIST[0], type: 'Theory' });

  const slots = WEEKDAY_SHORT.flatMap((d) => Object.values(week[d]).filter(Boolean) as Slot[]);
  const free = WEEKDAY_SHORT.reduce((n, d) => n + Object.values(week[d]).filter((s) => !s).length, 0);
  const practical = slots.filter((s) => s.type === 'Practical').length;
  const open = (day: string, period: string) => { if (mode !== 'class') return; const s = week[day][period]; setDraft(s ?? { subject: SUBJECTS[0], faculty: FACULTY[0], room: ROOM_LIST[0], type: 'Theory' }); setEdit({ day, period }); };
  const saveCell = () => { if (!edit) return; setWeek((w) => ({ ...w, [edit.day]: { ...w[edit.day], [edit.period]: draft } })); toast.success('Slot updated', `${edit.day} ${edit.period}: ${draft.subject}`); setEdit(null); };
  const clearCell = () => { if (!edit) return; setWeek((w) => ({ ...w, [edit.day]: { ...w[edit.day], [edit.period]: null } })); toast.info('Slot cleared'); setEdit(null); };

  return (
    <>
      <PageHeader title={label} description={mode === 'class' ? 'Weekly timetable by class. Select a slot to change the subject, faculty or room.' : 'Weekly teaching schedule for a faculty member.'}
        actions={<><Button variant="outline" onClick={() => toast.info('Print preview', 'Sample: no printer connected')}><Printer />Print</Button><Button variant="outline" onClick={() => toast.success('Timetable exported', 'Sample: no file was generated')}><Download />Export</Button>{mode === 'class' && <Button onClick={() => toast.success('Timetable published', 'Sample: students and faculty were not notified')}><Send />Publish</Button>}</>} />
      <Card className="mb-4 p-4">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {mode === 'class' ? (
            <>
              <Field label="Program">{(a) => <Select {...a} value={program} onValueChange={setProgram} options={opts(PROGRAM_LIST)} />}</Field>
              <Field label="Semester">{(a) => <Select {...a} value={sem} onValueChange={setSem} options={SEM_LIST.map((s) => ({ value: s, label: `Semester ${s}` }))} />}</Field>
              <Field label="Division">{(a) => <Select {...a} value={div} onValueChange={setDiv} options={opts(DIV_LIST)} />}</Field>
            </>
          ) : (
            <Field label="Faculty" className="sm:col-span-2">{(a) => <Select {...a} value={faculty} onValueChange={setFaculty} options={opts(FACULTY)} />}</Field>
          )}
          <Field label="Academic term">{(a) => <Select {...a} value="2026-27 odd" onValueChange={() => undefined} options={opts(['2026-27 odd', '2025-26 even'])} />}</Field>
        </div>
      </Card>

      <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <MetricCard label={mode === 'class' ? 'Lectures per week' : 'Teaching hours per week'} value={String(slots.length)} />
        <MetricCard label="Practical sessions" value={String(practical)} />
        <MetricCard label="Free periods" value={String(free)} />
        <MetricCard label={mode === 'class' ? 'Subjects' : 'Classes taught'} value={String(new Set(slots.map((s) => (mode === 'class' ? s.subject.replace(' lab', '') : s.faculty))).size)} />
      </div>

      <Card className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[53.75rem] table-fixed border-collapse text-sm">
            <caption className="sr-only">Weekly timetable</caption>
            <thead>
              <tr className="border-b border-border bg-background">
                <th scope="col" className="w-28 px-3 py-2.5 text-left font-semibold text-navy">Period</th>
                {WEEKDAYS.map((d) => <th key={d} scope="col" className="px-3 py-2.5 text-left font-semibold text-navy">{d}</th>)}
              </tr>
            </thead>
            <tbody>
              {PERIODS.map((p) => p.kind === 'break' ? (
                <tr key={p.id} className="border-b border-border bg-primary-soft/40">
                  <th scope="row" className="px-3 py-1.5 text-left text-support font-medium text-text-secondary">{p.title}<span className="block tabular font-normal text-subtle">{p.start} - {p.end}</span></th>
                  <td colSpan={6} className="px-3 py-1.5 text-center text-support tracking-wide text-subtle">{p.title} break</td>
                </tr>
              ) : (
                <tr key={p.id} className="border-b border-border last:border-0 align-top">
                  <th scope="row" className="px-3 py-2 text-left font-medium">{p.title}<span className="block text-support tabular font-normal text-subtle">{p.start} - {p.end}</span></th>
                  {WEEKDAY_SHORT.map((d) => {
                    const s = week[d][p.id];
                    return (
                      <td key={d} className="p-1.5">
                        <button type="button" disabled={mode !== 'class'} onClick={() => open(d, p.id)} aria-label={s ? `${d} ${p.title}: ${s.subject}. Edit` : `${d} ${p.title}: free. Assign`}
                          className={cn('flex min-h-[4.875rem] w-full flex-col rounded-control border p-2 text-left transition-colors duration-btn focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                            s ? (s.type === 'Practical' ? 'border-info/30 bg-info/5' : 'border-primary/20 bg-primary-soft/60') : 'border-dashed border-border bg-background/50', mode === 'class' && 'hover:border-primary')}>
                          {s ? (
                            <>
                              <span className="line-clamp-2 text-[0.8125rem] font-semibold leading-tight text-navy">{s.subject}</span>
                              <span className="mt-1 truncate text-support text-text-secondary">{s.faculty}</span>
                              <span className="mt-auto flex items-center gap-1 pt-1 text-support text-subtle">{s.room}{s.type === 'Practical' && <Badge variant="info" className="ml-auto px-1.5 py-0">Lab</Badge>}</span>
                            </>
                          ) : <span className="m-auto flex items-center gap-1 text-support text-subtle">{mode === 'class' ? <><Plus className="size-3.5" aria-hidden />Assign</> : 'Free'}</span>}
                        </button>
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      <Dialog open={!!edit} onOpenChange={(o) => !o && setEdit(null)}>
        <DialogContent title={edit ? `${edit.day} - ${PERIODS.find((x) => x.id === edit.period)?.title}` : 'Edit slot'} description="Changes apply to this class for the whole term." size="sm"
          footer={<><Button variant="ghost" onClick={clearCell}>Clear slot</Button><Button variant="outline" onClick={() => setEdit(null)}>Cancel</Button><Button onClick={saveCell}>Save slot</Button></>}>
          <div className="space-y-3">
            <Field label="Subject">{(a) => <Select {...a} value={draft.subject} onValueChange={(v) => setDraft((s) => ({ ...s, subject: v }))} options={opts(SUBJECTS)} />}</Field>
            <Field label="Faculty">{(a) => <Select {...a} value={draft.faculty} onValueChange={(v) => setDraft((s) => ({ ...s, faculty: v }))} options={opts(FACULTY)} />}</Field>
            <Field label="Room">{(a) => <Select {...a} value={draft.room} onValueChange={(v) => setDraft((s) => ({ ...s, room: v }))} options={opts(ROOM_LIST)} />}</Field>
            <Field label="Session type">{(a) => <Select {...a} value={draft.type} onValueChange={(v) => setDraft((s) => ({ ...s, type: v as Slot['type'] }))} options={opts(['Theory', 'Practical'])} />}</Field>
          </div>
        </DialogContent>
      </Dialog>
      <p className="mt-3 text-support text-subtle">{MOCK_NOTICE}</p>
    </>
  );
}

export const ClassTimetable = ({ label }: CustomProps) => <TimetableGrid mode="class" label={label} />;
export const FacultyTimetable = ({ label }: CustomProps) => <TimetableGrid mode="faculty" label={label} />;

const STEPS = ['Reading faculty workload', 'Placing practical blocks', 'Allocating theory lectures', 'Resolving room and faculty clashes', 'Balancing lectures across days'];

/** Generate timetable: constraints, a simulated run, then a result summary with open issues. */
export function GenerateTimetable({ label }: CustomProps) {
  const [program, setProgram] = React.useState<string>(PROGRAM_LIST[0]);
  const [sem, setSem] = React.useState('5');
  const [divs, setDivs] = React.useState<string[]>(['A', 'B']);
  const [days, setDays] = React.useState<string[]>(WEEKDAYS.slice(0, 5));
  const [perDay, setPerDay] = React.useState('6');
  const [consecutive, setConsecutive] = React.useState('2');
  const [rules, setRules] = React.useState({ clash: true, labs: true, spread: true, unavailable: true, firstPeriod: false });
  const [phase, setPhase] = React.useState<'idle' | 'running' | 'done'>('idle');
  const [progress, setProgress] = React.useState(0);
  React.useEffect(() => {
    if (phase !== 'running') return;
    const t = setInterval(() => setProgress((p) => { if (p >= 100) { clearInterval(t); setPhase('done'); toast.success('Timetable generated', 'Sample: review the result before publishing'); return 100; } return p + 5; }), 120);
    return () => clearInterval(t);
  }, [phase]);
  const run = () => { if (!divs.length || !days.length) { toast.error('Cannot generate', 'Choose at least one division and one working day'); return; } setProgress(0); setPhase('running'); };
  const total = divs.length * days.length * Number(perDay);
  const unplaced = Math.max(2, Math.round(total * 0.03));
  const issues = [
    { subject: 'Machine Learning lab', division: divs[0] ?? 'A', reason: 'Only one lab is free for a double period', status: 'Needs attention' },
    { subject: 'Operating Systems', division: divs[divs.length - 1] ?? 'A', reason: 'Faculty has no free slot on Friday', status: 'Needs attention' },
    { subject: 'Database Systems', division: divs[0] ?? 'A', reason: 'Room clash with Business Law resolved by moving to Block B - 12', status: 'Resolved' },
  ];
  const toggle = (list: string[], v: string) => (list.includes(v) ? list.filter((x) => x !== v) : [...list, v]);
  const ruleDefs: [keyof typeof rules, string][] = [['clash', 'Avoid faculty and room clashes'], ['labs', 'Keep practicals in two-period blocks'], ['spread', 'Spread each subject across the week'], ['unavailable', 'Respect faculty unavailability'], ['firstPeriod', 'Keep period 1 free on Mondays']];

  return (
    <>
      <PageHeader title={label} description="Set the constraints, run the generator, then review clashes before publishing." />
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-5">
        <Card className="space-y-4 p-5 lg:col-span-2">
          <h2 className="text-card-title text-navy">Constraints</h2>
          <Field label="Program">{(a) => <Select {...a} value={program} onValueChange={setProgram} options={opts(PROGRAM_LIST)} />}</Field>
          <Field label="Semester">{(a) => <Select {...a} value={sem} onValueChange={setSem} options={SEM_LIST.map((s) => ({ value: s, label: `Semester ${s}` }))} />}</Field>
          <fieldset><legend className="mb-1.5 text-sm font-medium">Divisions</legend><div className="flex flex-wrap gap-4">{DIV_LIST.map((d) => <div key={d} className="flex items-center gap-2"><Checkbox id={`div-${d}`} checked={divs.includes(d)} onCheckedChange={() => setDivs((x) => toggle(x, d))} /><OptionLabel id={`div-${d}`}>Division {d}</OptionLabel></div>)}</div></fieldset>
          <fieldset><legend className="mb-1.5 text-sm font-medium">Working days</legend><div className="flex flex-wrap gap-x-4 gap-y-2">{WEEKDAYS.map((d) => <div key={d} className="flex items-center gap-2"><Checkbox id={`day-${d}`} checked={days.includes(d)} onCheckedChange={() => setDays((x) => toggle(x, d))} /><OptionLabel id={`day-${d}`}>{d.slice(0, 3)}</OptionLabel></div>)}</div></fieldset>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Lectures per day">{(a) => <Select {...a} value={perDay} onValueChange={setPerDay} options={opts(['5', '6', '7'])} />}</Field>
            <Field label="Max consecutive lectures">{(a) => <Select {...a} value={consecutive} onValueChange={setConsecutive} options={opts(['2', '3', '4'])} />}</Field>
          </div>
          <div className="space-y-2.5 border-t border-border pt-4">
            {ruleDefs.map(([k, text]) => <div key={k} className="flex items-center gap-3"><Switch id={`rule-${k}`} checked={rules[k]} onCheckedChange={(v) => setRules((r) => ({ ...r, [k]: v }))} aria-label={text} /><OptionLabel id={`rule-${k}`}>{text}</OptionLabel></div>)}
          </div>
          <Button className="w-full" loading={phase === 'running'} onClick={run}><Wand2 />{phase === 'done' ? 'Generate again' : 'Generate timetable'}</Button>
        </Card>

        <div className="space-y-4 lg:col-span-3">
          {phase === 'idle' && <Card className="flex min-h-[20rem] flex-col items-center justify-center gap-2 p-8 text-center"><CalendarClock className="size-10 text-primary" strokeWidth={1.5} aria-hidden /><h2 className="text-card-title text-navy">No timetable generated yet</h2><p className="max-w-sm text-sm text-text-secondary">Choose a class and constraints, then run the generator. A draft is created; nothing is published until you confirm.</p></Card>}
          {phase === 'running' && (
            <Card className="space-y-4 p-6" aria-live="polite">
              <div className="flex items-center justify-between"><h2 className="text-card-title text-navy">Generating draft</h2><span className="tabular text-sm text-text-secondary">{progress}%</span></div>
              <Progress value={progress} label="Timetable generation progress" />
              <ul className="space-y-2 text-sm">{STEPS.map((s, i) => { const done = progress >= (i + 1) * 20; const now = !done && progress >= i * 20; return <li key={s} className="flex items-center justify-between"><span className={done ? 'text-foreground' : 'text-text-secondary'}>{s}</span>{done ? <StatusBadge status="Completed" /> : now ? <StatusBadge status="In progress" /> : <StatusBadge status="Not started" />}</li>; })}</ul>
            </Card>
          )}
          {phase === 'done' && (
            <>
              <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
                <MetricCard label="Lectures placed" value={`${total - unplaced} / ${total}`} />
                <MetricCard label="Clashes resolved" value="7" />
                <MetricCard label="Unplaced" value={String(unplaced)} hint="Need a manual slot" />
                <MetricCard label="Fitness score" value="94%" />
              </div>
              <Alert variant="warning" title="Review before publishing">{unplaced} lectures could not be placed without breaking a constraint. Fix them in the class timetable or relax a rule and run again.</Alert>
              <Card className="p-5">
                <h2 className="mb-3 text-card-title text-navy">Open issues</h2>
                <ul className="divide-y divide-border">{issues.map((i) => <li key={i.subject} className="flex flex-col gap-1 py-3 sm:flex-row sm:items-center sm:justify-between"><div><p className="text-sm font-medium">{i.subject} <span className="text-text-secondary">(Division {i.division})</span></p><p className="text-support text-text-secondary">{i.reason}</p></div><StatusBadge status={i.status} /></li>)}</ul>
                <div className="mt-4 flex flex-wrap justify-end gap-2">
                  <Button variant="outline" asChild><Link href="/academics/timetable/class"><Eye />Open class timetable</Link></Button>
                  <Button variant="ghost" onClick={() => { setPhase('idle'); setProgress(0); }}>Discard draft</Button>
                  <Button onClick={() => toast.success('Timetable published', 'Sample: nothing was sent to a server')}><Send />Publish timetable</Button>
                </div>
              </Card>
            </>
          )}
        </div>
      </div>
      <p className="mt-3 text-support text-subtle">{MOCK_NOTICE}</p>
    </>
  );
}
