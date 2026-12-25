'use client';
import * as React from 'react';
import { Printer, RotateCcw, Save } from 'lucide-react';
import { PageHeader } from '@/components/layout/page-header';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Field } from '@/components/ui/field';
import { Select } from '@/components/ui/select';
import { MOCK_NOTICE } from '@/lib/mock/gen';
import { cn } from '@/lib/utils';
import { toast } from '@/stores/toast-store';
import type { CustomProps } from '@/features/engine/types';
import { OBE_COURSES, POS, seedMapping, type Level } from './obe-data';

const LEVEL_STYLE: Record<Level, string> = {
  0: 'text-subtle hover:bg-primary-soft',
  1: 'bg-primary-soft text-primary',
  2: 'bg-primary/30 text-navy',
  3: 'bg-primary text-primary-foreground',
};
const LEVEL_WORD = ['not mapped', 'low', 'medium', 'high'];

function Matrix({ code }: { code: string }) {
  const course = OBE_COURSES.find((c) => c.code === code) ?? OBE_COURSES[0];
  const [m, setM] = React.useState<Level[][]>(() => seedMapping(code));
  const [dirty, setDirty] = React.useState(false);
  const cycle = (ri: number, ci: number) => { setDirty(true); setM((s) => s.map((row, i) => (i === ri ? row.map((v, j) => (j === ci ? (((v + 1) % 4) as Level) : v)) : row))); };
  const avg = POS.map((_, ci) => { const xs = m.map((r) => r[ci]).filter((v) => v > 0).map(Number); return xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0; });
  const unmapped = POS.filter((_, ci) => m.every((r) => r[ci] === 0)).length;
  return (
    <Card>
      <div className="no-print flex flex-wrap items-center justify-between gap-2 border-b border-border p-3">
        <div className="flex flex-wrap items-center gap-3 text-support text-text-secondary">
          <span className="font-medium text-navy">Strength of correlation</span>
          {[1, 2, 3].map((l) => <span key={l} className="flex items-center gap-1.5"><span className={cn('flex size-5 items-center justify-center rounded-[4px] text-[0.6875rem] font-semibold', LEVEL_STYLE[l as Level])}>{l}</span>{LEVEL_WORD[l]}</span>)}
          <span>Select a cell to change its level.</span>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={() => { setM(seedMapping(code)); setDirty(false); toast.info('Mapping reset', 'Changes were discarded') }} disabled={!dirty}><RotateCcw />Reset</Button>
          <Button variant="outline" size="sm" onClick={() => window.print()}><Printer />Print</Button>
          <Button size="sm" onClick={() => { setDirty(false); toast.success('CO-PO mapping saved', `${course.code} ${course.name} (sample)`); }}><Save />Save mapping</Button>
        </div>
      </div>
      <div className="print-sheet overflow-x-auto">
        <table className="w-full min-w-[56.25rem] border-collapse text-sm">
          <thead>
            <tr className="border-b border-border bg-background text-support text-text-secondary">
              <th scope="col" className="sticky left-0 z-10 min-w-[16.25rem] bg-background px-3 py-2.5 text-left font-medium">Course outcome</th>
              {POS.map((p) => <th key={p.code} scope="col" title={p.title} className="px-1 py-2.5 text-center font-medium tabular">{p.code}</th>)}
            </tr>
          </thead>
          <tbody>
            {m.map((row, ri) => (
              <tr key={ri} className="border-b border-border">
                <th scope="row" className="sticky left-0 z-10 bg-surface px-3 py-2 text-left font-normal"><span className="font-semibold text-navy">CO{ri + 1}</span> <span className="text-text-secondary">{course.cos[ri]}</span></th>
                {row.map((v, ci) => (
                  <td key={ci} className="px-1 py-1 text-center">
                    <button type="button" onClick={() => cycle(ri, ci)} aria-label={`CO${ri + 1} to ${POS[ci].code}: ${LEVEL_WORD[v]}. Select to change.`}
                      className={cn('mx-auto flex size-8 items-center justify-center rounded-control text-sm font-semibold tabular transition-colors', LEVEL_STYLE[v])}>{v || '-'}</button>
                  </td>
                ))}
              </tr>
            ))}
            <tr className="bg-background font-medium">
              <th scope="row" className="sticky left-0 z-10 bg-background px-3 py-2 text-left">Average strength</th>
              {avg.map((a, ci) => <td key={ci} className="px-1 py-2 text-center tabular">{a ? a.toFixed(1) : '-'}</td>)}
            </tr>
          </tbody>
        </table>
      </div>
      <div className="border-t border-border px-4 py-3 text-support text-text-secondary">
        {unmapped === 0 ? 'Every program outcome is covered by at least one course outcome.' : `${unmapped} program outcome${unmapped > 1 ? 's are' : ' is'} not covered by any course outcome in this course.`}
      </div>
    </Card>
  );
}

export function CoPoMapping({ label }: CustomProps) {
  const [code, setCode] = React.useState(OBE_COURSES[0].code);
  const course = OBE_COURSES.find((c) => c.code === code) ?? OBE_COURSES[0];
  return (
    <>
      <PageHeader title={label} description={`${course.code} ${course.name}, semester 5, B.Tech Computer Science. Map each course outcome to the program outcomes it supports.`} />
      <Card className="no-print mb-4 p-4">
        <div className="max-w-sm"><Field label="Course">{(a) => <Select {...a} value={code} onValueChange={setCode} options={OBE_COURSES.map((c) => ({ value: c.code, label: `${c.code} ${c.name}` }))} />}</Field></div>
      </Card>
      <Matrix key={code} code={code} />
      <p className="mt-3 text-support text-subtle">{MOCK_NOTICE}</p>
    </>
  );
}
