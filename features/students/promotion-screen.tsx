'use client';
import * as React from 'react';
import { ArrowRight, GraduationCap, TriangleAlert } from 'lucide-react';
import { PageHeader } from '@/components/layout/page-header';
import { MetricCard } from '@/components/cards/cards';
import { Alert } from '@/components/ui/alert';
import { Avatar } from '@/components/ui/avatar';
import { StatusBadge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
import { ConfirmDialog } from '@/components/ui/dialog';
import { Field } from '@/components/ui/field';
import { Select } from '@/components/ui/select';
import { toast } from '@/stores/toast-store';
import { MOCK_NOTICE, rngFor } from '@/lib/mock/gen';
import type { CustomProps } from '@/features/engine/types';
import { DIV_LIST, PROGRAM_LIST, SEM_LIST, makeRoster, opts } from '@/features/academics/data';

type Decision = 'Promote' | 'Detain' | 'Pass out';
interface PRow { id: string; roll: number; name: string; enrollment: string; result: 'Passed' | 'Failed' | 'On hold'; attendance: number; fees: 'Paid' | 'Due'; decision: Decision }

/** Promotion and roll-over: choose the from and to class, review each student's outcome, then confirm. */
export function PromotionScreen({ label }: CustomProps) {
  const [program, setProgram] = React.useState<string>(PROGRAM_LIST[0]);
  const [sem, setSem] = React.useState('5');
  const [div, setDiv] = React.useState('A');
  const [toDiv, setToDiv] = React.useState('A');
  const [previewed, setPreviewed] = React.useState(false);
  const last = sem === '8';
  const toSem = last ? 'Alumni' : String(Number(sem) + 1);

  const base = React.useMemo<PRow[]>(() => makeRoster(`promo|${program}|${sem}|${div}`, 26).map((s) => {
    const r = rngFor(`promo-row|${s.id}`);
    const result = r.weighted(['Passed', 'Failed', 'On hold'] as const, [18, 2, 1]);
    const fees = r.chance(0.12) ? 'Due' : 'Paid';
    const decision: Decision = result === 'Passed' && fees === 'Paid' ? (last ? 'Pass out' : 'Promote') : 'Detain';
    return { id: s.id, roll: s.roll, name: s.name, enrollment: s.enrollment, result, attendance: s.attendance, fees, decision };
  }), [program, sem, div, last]);
  const [rows, setRows] = React.useState<PRow[]>(base);
  const [picked, setPicked] = React.useState<Set<string>>(new Set());
  React.useEffect(() => { setRows(base); setPicked(new Set(base.filter((b) => b.decision !== 'Detain').map((b) => b.id))); setPreviewed(false); }, [base]);
  const [confirm, setConfirm] = React.useState(false); const [busy, setBusy] = React.useState(false);

  const selected = rows.filter((r) => picked.has(r.id));
  const count = (d: Decision) => selected.filter((r) => r.decision === d).length;
  const allOn = rows.length > 0 && picked.size === rows.length;
  const setDecision = (id: string, d: Decision) => setRows((rs) => rs.map((r) => (r.id === id ? { ...r, decision: d } : r)));
  const apply = async () => { setBusy(true); await new Promise((r) => setTimeout(r, 900)); setBusy(false); setConfirm(false); toast.success('Roll-over completed', `Sample: ${count('Promote') + count('Pass out')} moved, ${count('Detain')} retained. Nothing was sent to a server.`); setPreviewed(false); };

  return (
    <>
      <PageHeader title={label} description="Move a class to the next semester at year end. Review each student before you confirm." />
      <Card className="mb-4 p-5">
        <div className="grid grid-cols-1 items-end gap-4 lg:grid-cols-[1fr_auto_1fr]">
          <div>
            <h2 className="mb-2 text-card-title text-navy">From (2025-26)</h2>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <Field label="Program">{(a) => <Select {...a} value={program} onValueChange={setProgram} options={opts(PROGRAM_LIST)} />}</Field>
              <Field label="Semester">{(a) => <Select {...a} value={sem} onValueChange={setSem} options={SEM_LIST.map((s) => ({ value: s, label: `Semester ${s}` }))} />}</Field>
              <Field label="Division">{(a) => <Select {...a} value={div} onValueChange={(v) => { setDiv(v); setToDiv(v); }} options={opts(DIV_LIST)} />}</Field>
            </div>
          </div>
          <ArrowRight className="mx-auto hidden size-6 text-primary lg:block" aria-hidden />
          <div>
            <h2 className="mb-2 text-card-title text-navy">To (2026-27)</h2>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <Field label="Program">{(a) => <Select {...a} value={program} onValueChange={() => undefined} disabled options={opts([program])} />}</Field>
              <Field label="Semester">{(a) => <Select {...a} value={toSem} onValueChange={() => undefined} disabled options={opts([toSem])} />}</Field>
              <Field label="Division">{(a) => <Select {...a} value={toDiv} onValueChange={setToDiv} disabled={last} options={opts(DIV_LIST)} />}</Field>
            </div>
          </div>
        </div>
        <div className="mt-4 flex justify-end"><Button onClick={() => setPreviewed(true)}>Preview students</Button></div>
      </Card>

      {!previewed ? (
        <Card className="flex flex-col items-center gap-2 p-10 text-center"><GraduationCap className="size-10 text-primary" strokeWidth={1.5} aria-hidden /><h2 className="text-card-title text-navy">Preview the roll-over</h2><p className="max-w-md text-sm text-text-secondary">Select the class above and choose Preview students. Passed students with cleared fees are pre-selected for promotion.</p></Card>
      ) : (
        <>
          <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
            <MetricCard label="Students in class" value={String(rows.length)} />
            <MetricCard label={last ? 'To pass out' : 'To promote'} value={String(count(last ? 'Pass out' : 'Promote'))} />
            <MetricCard label="To retain (detain)" value={String(count('Detain'))} />
            <MetricCard label="Not selected" value={String(rows.length - selected.length)} hint="Stay in current class" />
          </div>
          {rows.some((r) => r.fees === 'Due') && <Alert variant="warning" title="Outstanding fees found" className="mb-4">{rows.filter((r) => r.fees === 'Due').length} students have dues. They are marked for detention by default; change the decision if the office has approved the move.</Alert>}
          <Card className="overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[47.5rem] text-sm">
                <caption className="sr-only">Students and their roll-over decision</caption>
                <thead><tr className="border-b border-border bg-background text-left text-support text-text-secondary">
                  <th scope="col" className="w-10 px-3 py-2.5"><Checkbox checked={allOn ? true : picked.size ? 'indeterminate' : false} onCheckedChange={(v) => setPicked(v === true ? new Set(rows.map((r) => r.id)) : new Set())} aria-label="Select all students" /></th>
                  <th scope="col" className="px-3 py-2.5 font-semibold">Roll</th><th scope="col" className="px-3 py-2.5 font-semibold">Student</th><th scope="col" className="px-3 py-2.5 font-semibold">Result</th><th scope="col" className="px-3 py-2.5 font-semibold">Attendance</th><th scope="col" className="px-3 py-2.5 font-semibold">Fees</th><th scope="col" className="w-44 px-3 py-2.5 font-semibold">Decision</th>
                </tr></thead>
                <tbody>{rows.map((r) => (
                  <tr key={r.id} className="border-b border-border last:border-0">
                    <td className="px-3 py-2"><Checkbox checked={picked.has(r.id)} onCheckedChange={(v) => setPicked((p) => { const n = new Set(p); if (v === true) n.add(r.id); else n.delete(r.id); return n; })} aria-label={`Select ${r.name}`} /></td>
                    <td className="px-3 py-2 tabular text-subtle">{r.roll}</td>
                    <td className="px-3 py-2"><div className="flex items-center gap-2.5"><Avatar name={r.name} size="sm" /><div className="leading-tight"><p className="font-medium">{r.name}</p><p className="text-support text-subtle tabular">{r.enrollment}</p></div></div></td>
                    <td className="px-3 py-2"><StatusBadge status={r.result} /></td>
                    <td className={`px-3 py-2 tabular ${r.attendance < 75 ? 'font-semibold text-danger-fg' : ''}`}>{r.attendance}%</td>
                    <td className="px-3 py-2"><StatusBadge status={r.fees} /></td>
                    <td className="px-3 py-2"><Select value={r.decision} onValueChange={(v) => setDecision(r.id, v as Decision)} aria-label={`Decision for ${r.name}`} options={opts(last ? ['Pass out', 'Detain'] : ['Promote', 'Detain'])} /></td>
                  </tr>))}
                </tbody>
              </table>
            </div>
            <div className="flex flex-col gap-3 border-t border-border p-4 sm:flex-row sm:items-center sm:justify-between">
              <p className="flex items-center gap-2 text-support text-text-secondary"><TriangleAlert className="size-4 text-warning-fg" aria-hidden />Roll-over changes the class of every selected student. Reversing it needs an administrator.</p>
              <Button disabled={!selected.length} onClick={() => setConfirm(true)}>Roll over {selected.length} students</Button>
            </div>
          </Card>
        </>
      )}
      <ConfirmDialog open={confirm} onOpenChange={setConfirm} loading={busy} title={`Roll over ${selected.length} students?`} description={`${program} Semester ${sem} Division ${div} moves to ${last ? 'alumni' : `Semester ${toSem} Division ${toDiv}`}; ${count('Detain')} students stay in the current class.`} confirmLabel="Confirm roll-over" onConfirm={apply} />
      <p className="mt-3 text-support text-subtle">{MOCK_NOTICE}</p>
    </>
  );
}
