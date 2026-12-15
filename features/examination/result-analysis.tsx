'use client';
import * as React from 'react';
import { Printer } from 'lucide-react';
import { AnalyticsCard, MetricCard } from '@/components/cards/cards';
import { AreaTrend, Donut, GroupedBars } from '@/components/charts/charts';
import { PageHeader } from '@/components/layout/page-header';
import { StatusBadge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Field } from '@/components/ui/field';
import { Select } from '@/components/ui/select';
import { MOCK_NOTICE, rngFor } from '@/lib/mock/gen';
import type { CustomProps } from '@/features/engine/types';
import { GRADE_BANDS, makeStudents, PROGRAM_OPTIONS, SEM5_COURSES } from './shared';

const EXAMS = ['End-semester examination, Dec 2026', 'Mid-semester examination, Sep 2026'];

export function ResultAnalysis({ label }: CustomProps) {
  const [exam, setExam] = React.useState(EXAMS[0]);
  const [program, setProgram] = React.useState<string>(PROGRAM_OPTIONS[0]);
  const seed = `${exam}|${program}`;

  const d = React.useMemo(() => {
    const r = rngFor(`analysis|${seed}`);
    const appeared = r.int(168, 190); const absent = r.int(2, 7);
    const grades = GRADE_BANDS.map((b, i) => ({ name: b.grade, Students: Math.max(1, Math.round(appeared * [0.06, 0.15, 0.22, 0.21, 0.14, 0.09, 0.06, 0.07][i] + r.int(-3, 3))) }));
    const failed = grades[grades.length - 1].Students; const passed = appeared - failed;
    const subjects = SEM5_COURSES.map((c) => ({ name: c.name.replace(' laboratory', ' lab'), 'Pass percentage': r.int(66, 98), 'Average marks': r.int(52, 78) }));
    const divisions = SEM5_COURSES.slice(0, 5).map((c) => ({ name: c.code, 'Division A': r.int(70, 97), 'Division B': r.int(66, 96), 'Division C': r.int(60, 95) }));
    const trend = ['Sem 1', 'Sem 2', 'Sem 3', 'Sem 4', 'Sem 5'].map((n) => ({ name: n, 'Pass percentage': r.int(78, 94), 'Distinction': r.int(18, 38) }));
    const toppers = makeStudents(seed, 5, 'TOP').map((s, i) => ({ ...s, sgpa: (9.8 - i * 0.22 - r.int(0, 8) / 100).toFixed(2), rank: i + 1 }));
    const weak = [...subjects].sort((a, b) => a['Pass percentage'] - b['Pass percentage']).slice(0, 3);
    return { appeared, absent, passed, failed, grades, subjects, divisions, trend, toppers, weak };
  }, [seed]);
  const passPct = Math.round((d.passed / d.appeared) * 100);

  return (
    <>
      <PageHeader title={label} description="Pass percentage, grade spread and subject performance for a published exam." actions={<Button variant="outline" className="no-print" onClick={() => window.print()}><Printer />Print analysis</Button>} />
      <Card className="no-print mb-4 p-4">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Field label="Exam">{(a) => <Select {...a} value={exam} onValueChange={setExam} options={EXAMS.map((v) => ({ value: v, label: v }))} />}</Field>
          <Field label="Program">{(a) => <Select {...a} value={program} onValueChange={setProgram} options={PROGRAM_OPTIONS.map((v) => ({ value: v, label: v }))} />}</Field>
        </div>
      </Card>
      <div className="space-y-4">
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
          <MetricCard label="Appeared" value={String(d.appeared)} hint={`${d.absent} absent`} />
          <MetricCard label="Passed" value={String(d.passed)} />
          <MetricCard label="Failed" value={String(d.failed)} />
          <MetricCard label="Pass percentage" value={`${passPct}%`} hint="Target 90%" />
          <MetricCard label="Class SGPA" value={(6.9 + (passPct % 10) / 10).toFixed(2)} />
        </div>
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <AnalyticsCard title="Grade distribution" description="Number of students per grade"><GroupedBars data={d.grades} xKey="name" series={[{ key: 'Students', label: 'Students' }]} /></AnalyticsCard>
          <AnalyticsCard title="Result split" description="Share of candidates by outcome"><Donut data={[{ name: 'Passed', value: d.passed }, { name: 'Failed', value: d.failed }, { name: 'Absent', value: d.absent }]} /></AnalyticsCard>
          <AnalyticsCard title="Subject-wise performance" description="Pass percentage and average marks"><GroupedBars horizontal data={d.subjects} xKey="name" series={[{ key: 'Pass percentage', label: 'Pass percentage' }, { key: 'Average marks', label: 'Average marks' }]} height={280} /></AnalyticsCard>
          <AnalyticsCard title="Division comparison" description="Pass percentage by course and division"><GroupedBars data={d.divisions} xKey="name" series={[{ key: 'Division A', label: 'Division A' }, { key: 'Division B', label: 'Division B' }, { key: 'Division C', label: 'Division C' }]} height={280} /></AnalyticsCard>
          <AnalyticsCard title="Semester trend" description="Pass percentage and distinction share" className="lg:col-span-2"><AreaTrend data={d.trend} xKey="name" series={[{ key: 'Pass percentage', label: 'Pass percentage' }, { key: 'Distinction', label: 'Distinction' }]} /></AnalyticsCard>
        </div>
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <Card className="p-4">
            <h2 className="text-card-title text-navy">Toppers</h2>
            <table className="mt-2 w-full text-sm"><thead><tr className="border-b border-border text-left text-support text-text-secondary"><th className="py-2 font-medium">Rank</th><th className="py-2 font-medium">Student</th><th className="py-2 text-right font-medium">SGPA</th></tr></thead>
              <tbody>{d.toppers.map((t) => <tr key={t.id} className="border-b border-border last:border-0"><td className="py-2 tabular">{t.rank}</td><td className="py-2"><span className="font-medium">{t.name}</span> <span className="text-support text-subtle tabular">{t.enrollment}</span></td><td className="py-2 text-right font-semibold tabular">{t.sgpa}</td></tr>)}</tbody></table>
          </Card>
          <Card className="p-4">
            <h2 className="text-card-title text-navy">Courses needing attention</h2>
            <p className="text-support text-text-secondary">Lowest pass percentage this exam</p>
            <ul className="mt-2 divide-y divide-border">{d.weak.map((w) => <li key={w.name} className="flex items-center justify-between gap-3 py-2.5 text-sm"><span className="font-medium">{w.name}</span><span className="flex items-center gap-3"><span className="tabular text-text-secondary">{w['Pass percentage']}% passed</span><StatusBadge status={w['Pass percentage'] < 75 ? 'Needs attention' : 'Review'} /></span></li>)}</ul>
          </Card>
        </div>
      </div>
      <p className="mt-3 text-support text-subtle">{MOCK_NOTICE}</p>
    </>
  );
}
