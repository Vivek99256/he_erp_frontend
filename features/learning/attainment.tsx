'use client';
import * as React from 'react';
import { Printer } from 'lucide-react';
import { AnalyticsCard, MetricCard } from '@/components/cards/cards';
import { GroupedBars } from '@/components/charts/charts';
import { PageHeader } from '@/components/layout/page-header';
import { StatusBadge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Field } from '@/components/ui/field';
import { Progress } from '@/components/ui/progress';
import { Select } from '@/components/ui/select';
import { MOCK_NOTICE, rngFor } from '@/lib/mock/gen';
import type { CustomProps } from '@/features/engine/types';
import { OBE_COURSES, POS, seedMapping } from './obe-data';

const TARGET = 60; // percentage of students scoring at least 60%
const DIRECT_W = 0.8; // direct assessment weight, indirect (course exit survey) 0.2
const levelOf = (v: number) => (v >= 70 ? 3 : v >= 60 ? 2 : v >= 50 ? 1 : 0);

export function Attainment({ label }: CustomProps) {
  const [code, setCode] = React.useState(OBE_COURSES[0].code);
  const course = OBE_COURSES.find((c) => c.code === code) ?? OBE_COURSES[0];

  const d = React.useMemo(() => {
    const r = rngFor(`attain|${code}`);
    const cos = course.cos.map((text, i) => {
      const ia = r.int(58, 92), mid = r.int(50, 90), ese = r.int(44, 88), assign = r.int(60, 96), survey = r.int(62, 94);
      const direct = ia * 0.2 + mid * 0.2 + ese * 0.6;
      const final = direct * DIRECT_W + survey * (1 - DIRECT_W);
      return { code: `CO${i + 1}`, text, ia, mid, ese, assign, survey, direct, final, level: levelOf(final), met: final >= TARGET };
    });
    const map = seedMapping(code);
    const pos = POS.map((p, pi) => {
      let w = 0, s = 0; map.forEach((row, ri) => { if (row[pi]) { w += row[pi]; s += row[pi] * cos[ri].final; } });
      return { code: p.code, title: p.title, value: w ? s / w : null };
    });
    return { cos, pos };
  }, [code, course]);

  const metCount = d.cos.filter((x) => x.met).length;
  const mapped = d.pos.filter((p) => p.value !== null) as { code: string; title: string; value: number }[];
  const overall = d.cos.reduce((a, x) => a + x.final, 0) / d.cos.length;

  return (
    <>
      <PageHeader title={label} description="Course outcome attainment from direct assessment (80%) and the course exit survey (20%), carried through to program outcomes." actions={<Button variant="outline" className="no-print" onClick={() => window.print()}><Printer />Print report</Button>} />
      <Card className="no-print mb-4 p-4"><div className="max-w-sm"><Field label="Course">{(a) => <Select {...a} value={code} onValueChange={setCode} options={OBE_COURSES.map((c) => ({ value: c.code, label: `${c.code} ${c.name}` }))} />}</Field></div></Card>
      <div className="space-y-4">
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <MetricCard label="Overall CO attainment" value={`${overall.toFixed(1)}%`} hint={`Target ${TARGET}%`} />
          <MetricCard label="Outcomes met" value={`${metCount} of ${d.cos.length}`} />
          <MetricCard label="Lowest outcome" value={[...d.cos].sort((a, b) => a.final - b.final)[0].code} hint={`${[...d.cos].sort((a, b) => a.final - b.final)[0].final.toFixed(1)}%`} />
          <MetricCard label="Program outcomes reached" value={`${mapped.filter((p) => p.value >= TARGET).length} of ${mapped.length}`} />
        </div>
        <Card className="overflow-hidden">
          <div className="border-b border-border p-4"><h2 className="text-card-title text-navy">Course outcome attainment</h2><p className="text-support text-text-secondary">Marks are the share of students scoring 60% or more in each tool.</p></div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[51.25rem] border-collapse text-sm">
              <thead><tr className="border-b border-border bg-background text-left text-support text-text-secondary">
                <th scope="col" className="px-3 py-2.5 font-medium">Outcome</th><th scope="col" className="px-3 py-2.5 text-right font-medium">Internal</th><th scope="col" className="px-3 py-2.5 text-right font-medium">Mid-sem</th><th scope="col" className="px-3 py-2.5 text-right font-medium">End-sem</th>
                <th scope="col" className="px-3 py-2.5 text-right font-medium">Direct</th><th scope="col" className="px-3 py-2.5 text-right font-medium">Exit survey</th><th scope="col" className="min-w-[10rem] px-3 py-2.5 font-medium">Final attainment</th><th scope="col" className="px-3 py-2.5 text-right font-medium">Level</th><th scope="col" className="px-3 py-2.5 font-medium">Against target</th>
              </tr></thead>
              <tbody>
                {d.cos.map((x) => (
                  <tr key={x.code} className="border-b border-border last:border-0">
                    <td className="px-3 py-2.5"><span className="font-semibold text-navy">{x.code}</span> <span className="text-text-secondary">{x.text}</span></td>
                    <td className="px-3 py-2.5 text-right tabular">{x.ia}%</td><td className="px-3 py-2.5 text-right tabular">{x.mid}%</td><td className="px-3 py-2.5 text-right tabular">{x.ese}%</td>
                    <td className="px-3 py-2.5 text-right tabular">{x.direct.toFixed(1)}%</td><td className="px-3 py-2.5 text-right tabular">{x.survey}%</td>
                    <td className="px-3 py-2.5"><div className="flex items-center gap-2"><Progress value={x.final} tone={x.met ? 'success' : 'warning'} label={`${x.code} attainment`} /><span className="tabular text-support font-semibold">{x.final.toFixed(1)}%</span></div></td>
                    <td className="px-3 py-2.5 text-right tabular font-semibold">{x.level}</td>
                    <td className="px-3 py-2.5"><StatusBadge status={x.met ? 'Completed' : 'Needs attention'} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <AnalyticsCard title="CO attainment against target" description="Final attainment per course outcome">
            <GroupedBars data={d.cos.map((x) => ({ name: x.code, Attained: Math.round(x.final * 10) / 10, Target: TARGET }))} xKey="name" series={[{ key: 'Attained', label: 'Attained' }, { key: 'Target', label: 'Target' }]} />
          </AnalyticsCard>
          <AnalyticsCard title="PO and PSO attainment" description="Weighted by the CO-PO mapping strength">
            <GroupedBars data={mapped.map((p) => ({ name: p.code, Attained: Math.round(p.value * 10) / 10, Target: TARGET }))} xKey="name" series={[{ key: 'Attained', label: 'Attained' }, { key: 'Target', label: 'Target' }]} />
          </AnalyticsCard>
        </div>
      </div>
      <p className="mt-3 text-support text-subtle">{MOCK_NOTICE}</p>
    </>
  );
}
