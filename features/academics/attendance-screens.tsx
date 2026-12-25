'use client';
import * as React from 'react';
import { CheckCircle2, Clock, Download, MessageSquare, RotateCcw, Save, Search, XCircle } from 'lucide-react';
import { PageHeader } from '@/components/layout/page-header';
import { MetricCard } from '@/components/cards/cards';
import { Alert } from '@/components/ui/alert';
import { Avatar } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { OptionLabel, Switch } from '@/components/ui/checkbox';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { DatePicker } from '@/components/ui/pickers';
import { Progress } from '@/components/ui/progress';
import { Select } from '@/components/ui/select';
import { StatusBadge } from '@/components/ui/badge';
import { toast } from '@/stores/toast-store';
import { useSession } from '@/hooks/use-session';
import { LiveAttendanceMark, LiveAttendanceRegister } from './live-attendance';
import { cn } from '@/lib/utils';
import { MOCK_NOTICE, SUBJECTS, fmtDate, rngFor } from '@/lib/mock/gen';
import type { CustomProps } from '@/features/engine/types';
import { DIV_LIST, LECTURE_PERIODS, PROGRAM_LIST, SEM_LIST, makeRoster, opts } from './data';

type Mark = 'P' | 'A' | 'L';
const MARKS: { v: Mark; label: string; Icon: typeof CheckCircle2; on: string }[] = [
  { v: 'P', label: 'Present', Icon: CheckCircle2, on: 'border-success/40 bg-success/10 text-success-fg' },
  { v: 'A', label: 'Absent', Icon: XCircle, on: 'border-danger/40 bg-danger/10 text-danger-fg' },
  { v: 'L', label: 'Late', Icon: Clock, on: 'border-warning/40 bg-warning/10 text-warning-fg' },
];

/** Class selector shared by the marking screen and the register. */
function ClassPicker({ program, setProgram, sem, setSem, div, setDiv }: { program: string; setProgram: (v: string) => void; sem: string; setSem: (v: string) => void; div: string; setDiv: (v: string) => void }) {
  return (
    <>
      <Field label="Program">{(a) => <Select {...a} value={program} onValueChange={setProgram} options={opts(PROGRAM_LIST)} />}</Field>
      <Field label="Semester">{(a) => <Select {...a} value={sem} onValueChange={setSem} options={SEM_LIST.map((s) => ({ value: s, label: `Semester ${s}` }))} />}</Field>
      <Field label="Division">{(a) => <Select {...a} value={div} onValueChange={setDiv} options={opts(DIV_LIST)} />}</Field>
    </>
  );
}

/** Mark attendance: lecture-wise roster with Present / Absent / Late toggles. */
export function AttendanceMark({ label }: CustomProps) {
  const { data: session } = useSession();
  if (session?.live) return <LiveAttendanceMark />;
  const [date, setDate] = React.useState('2026-08-12');
  const [program, setProgram] = React.useState<string>(PROGRAM_LIST[0]);
  const [sem, setSem] = React.useState('5');
  const [div, setDiv] = React.useState('A');
  const [period, setPeriod] = React.useState('P1');
  const subjects = React.useMemo(() => { const r = rngFor(`subjects|${program}|${sem}`); return [...SUBJECTS].sort(() => r.next() - 0.5).slice(0, 5); }, [program, sem]);
  const [subject, setSubject] = React.useState<string>(subjects[0]);
  React.useEffect(() => setSubject(subjects[0]), [subjects]);
  const roster = React.useMemo(() => makeRoster(`${program}|${sem}|${div}`, 28), [program, sem, div]);
  const [marks, setMarks] = React.useState<Record<string, Mark>>({});
  const [query, setQuery] = React.useState('');
  const [sms, setSms] = React.useState(true);
  const [saving, setSaving] = React.useState(false);
  const [saved, setSaved] = React.useState(false);
  React.useEffect(() => { setMarks(Object.fromEntries(roster.map((s) => [s.id, 'P' as Mark]))); setSaved(false); }, [roster, date, period]);
  const set = (id: string, m: Mark) => { setMarks((s) => ({ ...s, [id]: m })); setSaved(false); };
  const count = (m: Mark) => roster.filter((s) => marks[s.id] === m).length;
  const present = count('P'); const absent = count('A'); const late = count('L');
  const pct = roster.length ? Math.round(((present + late) / roster.length) * 100) : 0;
  const shown = roster.filter((s) => `${s.name} ${s.enrollment} ${s.roll}`.toLowerCase().includes(query.toLowerCase()));
  const save = async () => {
    setSaving(true); await new Promise((r) => setTimeout(r, 700)); setSaving(false); setSaved(true);
    toast.success('Attendance saved', `Sample: nothing was sent to a server. ${present} present, ${absent} absent, ${late} late.`);
  };
  const periodMeta = LECTURE_PERIODS.find((p) => p.id === period);

  return (
    <>
      <PageHeader title={label} description="Take attendance lecture by lecture. Everyone starts as present; change the exceptions and save." />
      <Card className="mb-4 p-4">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <Field label="Date">{(a) => <DatePicker {...a} value={date} onValueChange={setDate} />}</Field>
          <ClassPicker program={program} setProgram={setProgram} sem={sem} setSem={setSem} div={div} setDiv={setDiv} />
          <Field label="Lecture period">{(a) => <Select {...a} value={period} onValueChange={setPeriod} options={LECTURE_PERIODS.map((p) => ({ value: p.id, label: `${p.title} (${p.start} - ${p.end})` }))} />}</Field>
          <Field label="Subject" className="lg:col-span-2">{(a) => <Select {...a} value={subject} onValueChange={setSubject} options={opts(subjects)} />}</Field>
        </div>
      </Card>

      <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <MetricCard label="Students on roll" value={String(roster.length)} hint={`${fmtDate(date)}, ${periodMeta?.title ?? ''}`} />
        <MetricCard label="Present" value={String(present)} />
        <MetricCard label="Absent" value={String(absent)} />
        <MetricCard label="Late" value={String(late)} />
      </div>

      <Card className="overflow-hidden">
        <div className="flex flex-col gap-3 border-b border-border p-4 md:flex-row md:items-center md:justify-between">
          <div className="w-full md:max-w-xs"><Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search by name, roll or enrolment" aria-label="Search roster" leading={<Search />} /></div>
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="outline" size="sm" onClick={() => { setMarks(Object.fromEntries(roster.map((s) => [s.id, 'P' as Mark]))); setSaved(false); }}><CheckCircle2 />Mark all present</Button>
            <Button variant="ghost" size="sm" onClick={() => { setMarks(Object.fromEntries(roster.map((s) => [s.id, 'A' as Mark]))); setSaved(false); }}><XCircle />Mark all absent</Button>
            <Button variant="ghost" size="sm" onClick={() => { setMarks(Object.fromEntries(roster.map((s) => [s.id, 'P' as Mark]))); toast.info('Roster reset', 'All students set to present'); }}><RotateCcw />Reset</Button>
          </div>
        </div>
        <ul className="divide-y divide-border" aria-label="Class roster">
          {shown.map((s) => (
            <li key={s.id} className="flex flex-col gap-2 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex min-w-0 items-center gap-3">
                <span className="w-7 shrink-0 text-right text-support tabular text-subtle">{s.roll}</span>
                <Avatar name={s.name} size="sm" />
                <div className="min-w-0 leading-tight"><p className="truncate text-sm font-medium">{s.name}</p><p className="text-support text-subtle tabular">{s.enrollment} - overall {s.attendance}%</p></div>
                {s.attendance < 75 && <StatusBadge status="Shortage" />}
              </div>
              <div role="group" aria-label={`Attendance for ${s.name}`} className="flex shrink-0 gap-1.5 pl-10 sm:pl-0">
                {MARKS.map(({ v, label: l, Icon, on }) => (
                  <button key={v} type="button" aria-pressed={marks[s.id] === v} onClick={() => set(s.id, v)}
                    className={cn('inline-flex h-8 items-center gap-1 rounded-control border px-2.5 text-[0.8125rem] font-medium transition-colors duration-btn focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring', marks[s.id] === v ? on : 'border-border bg-surface text-text-secondary hover:border-sky hover:bg-background')}>
                    <Icon className="size-3.5" aria-hidden />{l}
                  </button>
                ))}
              </div>
            </li>
          ))}
          {shown.length === 0 && <li className="px-4 py-8 text-center text-sm text-text-secondary">No student matches your search.</li>}
        </ul>
        <div className="sticky bottom-0 flex flex-col gap-3 border-t border-border bg-surface/95 p-4 backdrop-blur sm:flex-row sm:items-center sm:justify-between">
          <div className="flex min-w-0 items-center gap-3 sm:w-72">
            <Progress value={pct} label="Class attendance for this lecture" tone={pct < 75 ? 'danger' : 'success'} /><span className="tabular text-sm font-medium">{pct}%</span>
          </div>
          <div className="flex flex-wrap items-center gap-4">
            <div className="flex items-center gap-2"><Switch id="sms" checked={sms} onCheckedChange={setSms} aria-label="Notify guardians of absent students" /><OptionLabel id="sms"><span className="inline-flex items-center gap-1"><MessageSquare className="size-3.5" aria-hidden />Notify guardians of absentees</span></OptionLabel></div>
            <Button loading={saving} onClick={save}><Save />Save attendance</Button>
          </div>
        </div>
      </Card>
      {saved && <Alert variant="success" title="Attendance recorded" className="mt-4">{fmtDate(date)}, {periodMeta?.title}, {subject}: {present} present, {absent} absent, {late} late. {sms && absent > 0 ? `${absent} guardian notices queued.` : ''}</Alert>}
      <p className="mt-3 text-support text-subtle">{MOCK_NOTICE}</p>
    </>
  );
}

const MONTHS = [{ v: '2026-08', l: 'August 2026' }, { v: '2026-07', l: 'July 2026' }, { v: '2026-06', l: 'June 2026' }];
const TODAY = '2026-08-12';
const HOLIDAYS: Record<string, string> = { '2026-08-15': 'Independence Day', '2026-07-29': 'Muharram', '2026-06-26': 'Summer break ends' };

/** Monthly attendance register: students x days, P / A / L / H with totals. */
export function AttendanceRegister({ label }: CustomProps) {
  const { data: session } = useSession();
  if (session?.live) return <LiveAttendanceRegister />;
  const [month, setMonth] = React.useState('2026-08');
  const [program, setProgram] = React.useState<string>(PROGRAM_LIST[0]);
  const [sem, setSem] = React.useState('5');
  const [div, setDiv] = React.useState('A');
  const [y, m] = month.split('-').map(Number);
  const days = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const roster = React.useMemo(() => makeRoster(`${program}|${sem}|${div}`, 20), [program, sem, div]);
  const grid = React.useMemo(() => roster.map((s) => {
    const r = rngFor(`reg|${s.id}|${month}`);
    const habit = s.attendance / 100;
    const cells = Array.from({ length: days }, (_, i) => {
      const iso = `${month}-${String(i + 1).padStart(2, '0')}`;
      const dow = new Date(Date.UTC(y, m - 1, i + 1)).getUTCDay();
      if (dow === 0) return 'S'; if (HOLIDAYS[iso]) return 'H'; if (iso > TODAY) return '';
      return r.chance(habit) ? (r.chance(0.04) ? 'L' : 'P') : 'A';
    });
    const p = cells.filter((c) => c === 'P' || c === 'L').length; const a = cells.filter((c) => c === 'A').length;
    return { s, cells, p, a, pct: p + a ? Math.round((p / (p + a)) * 100) : 0 };
  }), [roster, month, days, y, m]);
  const cellCls: Record<string, string> = { P: 'text-success-fg', A: 'bg-danger/10 font-semibold text-danger-fg', L: 'bg-warning/10 text-warning-fg', H: 'text-info-fg', S: 'bg-background text-subtle', '': '' };
  const avg = grid.length ? Math.round(grid.reduce((x, g) => x + g.pct, 0) / grid.length) : 0;

  return (
    <>
      <PageHeader title={label} description="Month-wise register for a class. P present, A absent, L late, H holiday, S Sunday."
        actions={<Button variant="outline" onClick={() => toast.success('Register exported', 'Sample: no file was generated')}><Download />Export register</Button>} />
      <Card className="mb-4 p-4">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <Field label="Month">{(a) => <Select {...a} value={month} onValueChange={setMonth} options={MONTHS.map((x) => ({ value: x.v, label: x.l }))} />}</Field>
          <ClassPicker program={program} setProgram={setProgram} sem={sem} setSem={setSem} div={div} setDiv={setDiv} />
        </div>
      </Card>
      <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <MetricCard label="Students" value={String(grid.length)} />
        <MetricCard label="Average attendance" value={`${avg}%`} />
        <MetricCard label="Below 75%" value={String(grid.filter((g) => g.pct < 75).length)} hint="Shortage risk" />
        <MetricCard label="Working days so far" value={String(grid[0]?.cells.filter((c) => c === 'P' || c === 'A' || c === 'L').length ?? 0)} />
      </div>
      <Card className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full min-w-max border-collapse text-support tabular">
            <caption className="sr-only">Attendance register, {MONTHS.find((x) => x.v === month)?.l}</caption>
            <thead>
              <tr className="border-b border-border bg-background">
                <th scope="col" className="sticky left-0 z-10 w-44 bg-background px-3 py-2 text-left font-semibold text-navy">Student</th>
                {Array.from({ length: days }, (_, i) => <th key={i} scope="col" className="w-7 px-0.5 py-2 text-center font-medium text-text-secondary">{i + 1}</th>)}
                <th scope="col" className="px-2 py-2 text-center font-semibold text-navy">Present</th>
                <th scope="col" className="px-2 py-2 text-center font-semibold text-navy">Absent</th>
                <th scope="col" className="px-2 py-2 text-center font-semibold text-navy">%</th>
              </tr>
            </thead>
            <tbody>
              {grid.map(({ s, cells, p, a, pct }) => (
                <tr key={s.id} className="border-b border-border last:border-0 hover:bg-background/60">
                  <th scope="row" className="sticky left-0 z-10 bg-surface px-3 py-1.5 text-left font-medium"><span className="mr-2 text-subtle">{s.roll}</span>{s.name}</th>
                  {cells.map((c, i) => <td key={i} className={cn('h-8 w-7 px-0.5 text-center', cellCls[c])}>{c}</td>)}
                  <td className="px-2 text-center">{p}</td><td className="px-2 text-center">{a}</td>
                  <td className={cn('px-2 text-center font-semibold', pct < 75 ? 'text-danger-fg' : 'text-success-fg')}>{pct}%</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
      <p className="mt-3 text-support text-subtle">{MOCK_NOTICE}</p>
    </>
  );
}
