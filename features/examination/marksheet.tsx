'use client';
import * as React from 'react';
import { Download, GraduationCap, Printer } from 'lucide-react';
import { PageHeader } from '@/components/layout/page-header';
import { StatusBadge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Field } from '@/components/ui/field';
import { Select } from '@/components/ui/select';
import { fmtDate, MOCK_NOTICE, rngFor } from '@/lib/mock/gen';
import { toast } from '@/stores/toast-store';
import type { CustomProps } from '@/features/engine/types';
import { gradeFor, makeStudents, SEM5_COURSES } from './shared';

const TEMPLATES = ['Semester grade card (CBCS)', 'Consolidated marksheet', 'Progress report'];

export function MarksheetPreview({ label }: CustomProps) {
  const students = React.useMemo(() => makeStudents('marksheet', 8), []);
  const [sid, setSid] = React.useState(students[0].id);
  const [template, setTemplate] = React.useState(TEMPLATES[0]);
  const [sem, setSem] = React.useState('5');
  const s = students.find((x) => x.id === sid) ?? students[0];

  const data = React.useMemo(() => {
    const r = rngFor(`sheet|${sid}|${sem}`);
    const base = r.int(52, 92);
    const lines = SEM5_COURSES.map((c) => {
      const pct = Math.max(30, Math.min(99, base + r.int(-14, 10)));
      const ia = Math.round((20 * pct) / 100 + r.int(-1, 1)); const mid = Math.round((20 * pct) / 100 + r.int(-1, 1));
      const ese = Math.max(0, Math.min(60, pct - Math.min(20, Math.max(0, ia)) - Math.min(20, Math.max(0, mid))));
      const iaC = Math.min(20, Math.max(0, ia)); const midC = Math.min(20, Math.max(0, mid));
      const total = iaC + midC + ese; const g = gradeFor(total);
      return { ...c, ia: iaC, mid: midC, ese, total, grade: g.grade, gp: g.gp, pass: total >= 40 };
    });
    const credits = lines.reduce((a, l) => a + l.credits, 0);
    const sgpa = lines.reduce((a, l) => a + l.gp * l.credits, 0) / credits;
    const cgpa = Math.max(5, Math.min(9.9, sgpa + r.int(-6, 6) / 10));
    return { lines, credits, earned: lines.filter((l) => l.pass).reduce((a, l) => a + l.credits, 0), sgpa, cgpa, total: lines.reduce((a, l) => a + l.total, 0), allPass: lines.every((l) => l.pass) };
  }, [sid, sem]);

  return (
    <>
      <PageHeader title={label} description="Preview the marksheet exactly as it prints. Pick a student and template." actions={<div className="no-print flex gap-2"><Button variant="outline" onClick={() => toast.success('Marksheet PDF prepared', `${s.name}, semester ${sem} (sample)`)}><Download />Download PDF</Button><Button onClick={() => window.print()}><Printer />Print</Button></div>} />
      <Card className="no-print mb-4 p-4">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <Field label="Student">{(a) => <Select {...a} value={sid} onValueChange={setSid} options={students.map((x) => ({ value: x.id, label: `${x.name} (${x.enrollment})` }))} />}</Field>
          <Field label="Semester">{(a) => <Select {...a} value={sem} onValueChange={setSem} options={['1', '2', '3', '4', '5', '6'].map((v) => ({ value: v, label: `Semester ${v}` }))} />}</Field>
          <Field label="Template">{(a) => <Select {...a} value={template} onValueChange={setTemplate} options={TEMPLATES.map((v) => ({ value: v, label: v }))} />}</Field>
        </div>
      </Card>
      <Card className="print-sheet mx-auto max-w-3xl p-5 sm:p-8">
        <div className="flex flex-col items-center border-b-2 border-navy pb-4 text-center">
          <span className="flex size-12 items-center justify-center rounded-full bg-primary-soft text-primary" aria-hidden><GraduationCap className="size-6" /></span>
          <h2 className="mt-2 text-section text-navy">EduVanta Institute of Technology</h2>
          <p className="text-support text-text-secondary">Affiliated to a state university. Approved by AICTE. Accredited by NAAC.</p>
          <p className="mt-2 text-sm font-semibold uppercase tracking-wide text-navy">{template === TEMPLATES[0] ? 'Statement of grades' : template}</p>
          <p className="text-support text-text-secondary">B.Tech Computer Science, semester {sem}, end-semester examination December 2026</p>
        </div>
        <dl className="mt-4 grid grid-cols-2 gap-x-6 gap-y-2 text-sm sm:grid-cols-4">
          <div className="col-span-2"><dt className="text-support text-text-secondary">Name of student</dt><dd className="font-semibold">{s.name}</dd></div>
          <div><dt className="text-support text-text-secondary">Enrollment no</dt><dd className="tabular font-medium">{s.enrollment}</dd></div>
          <div><dt className="text-support text-text-secondary">Seat no</dt><dd className="tabular font-medium">26{sem}A{s.roll}</dd></div>
        </dl>
        <div className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[560px] border-collapse text-sm">
            <thead>
              <tr className="border-y border-border bg-background text-support text-text-secondary">
                <th scope="col" className="px-2 py-2 text-left font-medium">Course</th><th scope="col" className="px-2 py-2 text-right font-medium">Credits</th>
                <th scope="col" className="px-2 py-2 text-right font-medium">Internal (20)</th><th scope="col" className="px-2 py-2 text-right font-medium">Mid-sem (20)</th><th scope="col" className="px-2 py-2 text-right font-medium">End-sem (60)</th>
                <th scope="col" className="px-2 py-2 text-right font-medium">Total (100)</th><th scope="col" className="px-2 py-2 text-right font-medium">Grade</th><th scope="col" className="px-2 py-2 text-right font-medium">Grade point</th>
              </tr>
            </thead>
            <tbody>
              {data.lines.map((l) => (
                <tr key={l.code} className="border-b border-border">
                  <td className="px-2 py-2"><span className="tabular text-text-secondary">{l.code}</span> {l.name}</td>
                  <td className="px-2 py-2 text-right tabular">{l.credits}</td><td className="px-2 py-2 text-right tabular">{l.ia}</td><td className="px-2 py-2 text-right tabular">{l.mid}</td><td className="px-2 py-2 text-right tabular">{l.ese}</td>
                  <td className="px-2 py-2 text-right font-semibold tabular">{l.total}</td><td className={`px-2 py-2 text-right font-semibold ${l.pass ? '' : 'text-danger-fg'}`}>{l.grade}</td><td className="px-2 py-2 text-right tabular">{l.gp}</td>
                </tr>
              ))}
            </tbody>
            <tfoot><tr className="bg-background font-semibold"><td className="px-2 py-2">Total</td><td className="px-2 py-2 text-right tabular">{data.credits}</td><td colSpan={3} /><td className="px-2 py-2 text-right tabular">{data.total}</td><td colSpan={2} /></tr></tfoot>
          </table>
        </div>
        <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
          {[['Credits earned', `${data.earned} of ${data.credits}`], ['SGPA', data.sgpa.toFixed(2)], ['CGPA', data.cgpa.toFixed(2)], ['Percentage (approx.)', `${((data.cgpa - 0.75) * 10).toFixed(1)}%`]].map(([k, v]) => (
            <div key={k} className="rounded-control border border-border p-3"><p className="text-support text-text-secondary">{k}</p><p className="tabular text-card-title text-navy">{v}</p></div>
          ))}
        </div>
        <div className="mt-4 flex flex-wrap items-center gap-2 text-sm"><span className="text-text-secondary">Result</span><StatusBadge status={data.allPass ? 'Passed' : 'Failed'} /><span className="text-text-secondary">Declared on</span><span className="tabular font-medium">{fmtDate('2026-12-28')}</span></div>
        <p className="mt-3 text-support text-text-secondary">Grade scale: O 90 to 100 (10), A+ 80 to 89 (9), A 70 to 79 (8), B+ 60 to 69 (7), B 50 to 59 (6), C 45 to 49 (5), P 40 to 44 (4), F below 40 (0).</p>
        <div className="mt-8 flex items-end justify-between text-support text-text-secondary"><div className="w-40 border-t border-border pt-1">Date: {fmtDate('2026-12-28')}</div><div className="w-48 border-t border-border pt-1 text-right">Controller of Examinations</div></div>
      </Card>
      <p className="mt-3 text-support text-subtle">{MOCK_NOTICE}</p>
    </>
  );
}
