'use client';
import * as React from 'react';
import { GraduationCap, Printer, Ticket } from 'lucide-react';
import { PageHeader } from '@/components/layout/page-header';
import { Avatar } from '@/components/ui/avatar';
import { StatusBadge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
import { Field } from '@/components/ui/field';
import { Select } from '@/components/ui/select';
import { fmtDate, fmtMoney, MOCK_NOTICE, rngFor } from '@/lib/mock/gen';
import { toast } from '@/stores/toast-store';
import type { CustomProps } from '@/features/engine/types';
import { DIV_OPTIONS, EXAM_OPTIONS, makeStudents, PROGRAM_OPTIONS, SEM5_COURSES, SEM_OPTIONS, type Student } from './shared';

const opt = (a: readonly string[]) => a.map((v) => ({ value: v, label: v }));
const SCHEDULE = ['2026-12-01', '2026-12-03', '2026-12-05', '2026-12-08', '2026-12-10', '2026-12-12'];

interface Eligibility { s: Student; attendance: number; due: number; ok: boolean; reason: string }

/** Printable hall ticket. Used by the generator preview. */
export function HallTicketCard({ s, exam, program, sem, ticketNo, centre }: { s: Student; exam: string; program: string; sem: string; ticketNo: string; centre: string }) {
  return (
    <div className="print-sheet rounded-card border border-border bg-surface p-5">
      <div className="flex items-start gap-3 border-b border-border pb-3">
        <span className="flex size-10 shrink-0 items-center justify-center rounded-control bg-primary-soft text-primary" aria-hidden><GraduationCap className="size-5" /></span>
        <div className="min-w-0 flex-1">
          <p className="text-card-title text-navy">EduVanta Institute of Technology</p>
          <p className="text-support text-text-secondary">Office of the Controller of Examinations</p>
        </div>
        <div className="text-right"><p className="text-support text-text-secondary">Hall ticket no</p><p className="tabular text-sm font-bold text-navy">{ticketNo}</p></div>
      </div>
      <p className="mt-3 text-center text-sm font-semibold uppercase tracking-wide text-navy">{exam}</p>
      <div className="mt-3 flex gap-4">
        <dl className="grid min-w-0 flex-1 grid-cols-2 gap-x-4 gap-y-2 text-sm">
          <div className="col-span-2"><dt className="text-support text-text-secondary">Candidate name</dt><dd className="font-semibold">{s.name}</dd></div>
          <div><dt className="text-support text-text-secondary">Enrollment no</dt><dd className="tabular font-medium">{s.enrollment}</dd></div>
          <div><dt className="text-support text-text-secondary">Roll no</dt><dd className="tabular font-medium">{s.roll}</dd></div>
          <div className="col-span-2"><dt className="text-support text-text-secondary">Program</dt><dd className="font-medium">{program}, semester {sem}</dd></div>
          <div className="col-span-2"><dt className="text-support text-text-secondary">Examination centre</dt><dd className="font-medium">{centre}</dd></div>
        </dl>
        <div className="flex w-24 shrink-0 flex-col items-center gap-1">
          <Avatar name={s.name} size="lg" className="!size-20 rounded-control text-lg" />
          <span className="text-[0.6875rem] text-subtle">Photograph</span>
        </div>
      </div>
      <div className="mt-4 overflow-x-auto">
        <table className="w-full min-w-[26.25rem] border-collapse text-sm">
          <thead><tr className="border-y border-border bg-background text-left text-support text-text-secondary"><th className="px-2 py-1.5 font-medium">Date</th><th className="px-2 py-1.5 font-medium">Course</th><th className="px-2 py-1.5 font-medium">Session</th></tr></thead>
          <tbody>
            {SEM5_COURSES.slice(0, 5).map((c, i) => (
              <tr key={c.code} className="border-b border-border last:border-0"><td className="px-2 py-1.5 tabular">{fmtDate(SCHEDULE[i])}</td><td className="px-2 py-1.5">{c.code} {c.name}</td><td className="px-2 py-1.5 text-text-secondary">{i % 2 ? '2:00 pm to 5:00 pm' : '10:00 am to 1:00 pm'}</td></tr>
            ))}
          </tbody>
        </table>
      </div>
      <ul className="mt-3 list-disc space-y-0.5 pl-5 text-support text-text-secondary">
        <li>Carry this hall ticket and your college identity card to every paper.</li>
        <li>Report to the examination hall 20 minutes before the start time.</li>
        <li>Mobile phones and smart watches are not allowed inside the hall.</li>
      </ul>
      <div className="mt-6 flex items-end justify-between gap-4 text-support text-text-secondary">
        <div className="w-36 border-t border-border pt-1">Candidate signature</div>
        <div className="w-44 border-t border-border pt-1 text-right">Controller of Examinations</div>
      </div>
    </div>
  );
}

export function HallTicketGenerator({ label }: CustomProps) {
  const [exam, setExam] = React.useState<string>(EXAM_OPTIONS[0]);
  const [program, setProgram] = React.useState<string>(PROGRAM_OPTIONS[0]);
  const [sem, setSem] = React.useState('5');
  const [div, setDiv] = React.useState('A');
  const seed = `${exam}|${program}|${sem}|${div}`;

  const rows = React.useMemo<Eligibility[]>(() => {
    const r = rngFor(`ht|${seed}`);
    return makeStudents(seed, 14).map((s) => {
      const attendance = r.chance(0.18) ? r.int(52, 74) : r.int(76, 98);
      const due = r.chance(0.15) ? r.int(4, 40) * 500 : 0;
      const reason = attendance < 75 ? `Attendance ${attendance}% is below 75%` : due ? `Fee due ${fmtMoney(due)}` : 'Eligible';
      return { s, attendance, due, ok: attendance >= 75 && due === 0, reason };
    });
  }, [seed]);

  const [picked, setPicked] = React.useState<Record<string, boolean>>({});
  const [previewId, setPreviewId] = React.useState<string | null>(null);
  React.useEffect(() => { setPicked({}); setPreviewId(null); }, [seed]);
  const eligible = rows.filter((x) => x.ok);
  const chosen = rows.filter((x) => picked[x.s.id]);
  const preview = rows.find((x) => x.s.id === (previewId ?? eligible[0]?.s.id)) ?? rows[0];
  const allOn = eligible.length > 0 && eligible.every((x) => picked[x.s.id]);

  const generate = () => {
    if (!chosen.length) return toast.warning('Select students first', 'Tick at least one eligible student');
    const blocked = chosen.filter((x) => !x.ok).length;
    if (blocked) return toast.error('Blocked students selected', `${blocked} selected student${blocked > 1 ? 's do' : ' does'} not meet the eligibility rules`);
    toast.success(`${chosen.length} hall ticket${chosen.length > 1 ? 's' : ''} generated`, 'They are now listed under Issued tickets (sample)');
  };

  return (
    <>
      <PageHeader title={label} description="Tickets are issued only to students with at least 75% attendance and no fee dues." actions={<Button variant="outline" className="no-print" onClick={() => window.print()}><Printer />Print preview</Button>} />
      <Card className="no-print mb-4 p-4">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <Field label="Exam">{(a) => <Select {...a} value={exam} onValueChange={setExam} options={opt(EXAM_OPTIONS)} />}</Field>
          <Field label="Program">{(a) => <Select {...a} value={program} onValueChange={setProgram} options={opt(PROGRAM_OPTIONS)} />}</Field>
          <Field label="Semester">{(a) => <Select {...a} value={sem} onValueChange={setSem} options={opt(SEM_OPTIONS)} />}</Field>
          <Field label="Division">{(a) => <Select {...a} value={div} onValueChange={setDiv} options={opt(DIV_OPTIONS)} />}</Field>
        </div>
      </Card>
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,1fr)_480px]">
        <Card className="no-print">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border p-3">
            <p className="text-sm text-text-secondary"><span className="font-semibold text-navy">{eligible.length}</span> of {rows.length} students eligible, {chosen.length} selected</p>
            <Button size="sm" onClick={generate}><Ticket />Generate tickets</Button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[35rem] border-collapse text-sm">
              <thead><tr className="border-b border-border bg-background text-left text-support text-text-secondary">
                <th scope="col" className="w-10 px-3 py-2.5"><Checkbox aria-label="Select all eligible students" checked={allOn} onCheckedChange={(v) => setPicked(v === true ? Object.fromEntries(eligible.map((x) => [x.s.id, true])) : {})} /></th>
                <th scope="col" className="px-3 py-2.5 font-medium">Student</th><th scope="col" className="px-3 py-2.5 font-medium">Attendance</th><th scope="col" className="px-3 py-2.5 font-medium">Eligibility</th><th scope="col" className="px-3 py-2.5 text-right font-medium"><span className="sr-only">Preview</span></th>
              </tr></thead>
              <tbody>
                {rows.map((x) => (
                  <tr key={x.s.id} className="border-b border-border last:border-0 hover:bg-background/60">
                    <td className="px-3 py-2"><Checkbox aria-label={`Select ${x.s.name}`} disabled={!x.ok} checked={!!picked[x.s.id]} onCheckedChange={(v) => setPicked((p) => ({ ...p, [x.s.id]: v === true }))} /></td>
                    <td className="px-3 py-2"><p className="font-medium">{x.s.name}</p><p className="text-support text-subtle tabular">{x.s.enrollment}</p></td>
                    <td className={`px-3 py-2 tabular ${x.attendance < 75 ? 'font-semibold text-danger-fg' : ''}`}>{x.attendance}%</td>
                    <td className="px-3 py-2"><div className="flex flex-wrap items-center gap-2"><StatusBadge status={x.ok ? 'Ready' : 'Blocked'} />{!x.ok && <span className="text-support text-text-secondary">{x.reason}</span>}</div></td>
                    <td className="px-3 py-2 text-right"><Button variant="ghost" size="sm" disabled={!x.ok} onClick={() => setPreviewId(x.s.id)} aria-label={`Preview hall ticket for ${x.s.name}`}>Preview</Button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
        <div>
          <p className="no-print mb-2 text-sm font-medium text-navy">Preview</p>
          <HallTicketCard s={preview.s} exam={exam} program={program} sem={sem} ticketNo={`HT-26-${sem}${div}-${preview.s.roll}${preview.s.enrollment.slice(-3)}`} centre="Main campus, Block A - 101" />
        </div>
      </div>
      <p className="no-print mt-3 text-support text-subtle">{MOCK_NOTICE}</p>
    </>
  );
}
