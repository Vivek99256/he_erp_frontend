'use client';
import * as React from 'react';
import { Download } from 'lucide-react';
import { AnalyticsCard, MetricCard } from '@/components/cards/cards';
import { GroupedBars } from '@/components/charts/charts';
import { PageHeader } from '@/components/layout/page-header';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Field } from '@/components/ui/field';
import { Progress } from '@/components/ui/progress';
import { Select } from '@/components/ui/select';
import { MOCK_NOTICE, personName, rngFor } from '@/lib/mock/gen';
import { cn } from '@/lib/utils';
import { toast } from '@/stores/toast-store';
import type { CustomProps } from '@/features/engine/types';

/** Job role -> skills with the level expected at placement (0 none, 1 basic, 2 working, 3 proficient, 4 expert). Legacy: skill/ matrix, jobrole, assessment. */
const ROLES: Record<string, { skill: string; need: number }[]> = {
  'Software engineer': [{ skill: 'Data structures', need: 3 }, { skill: 'Python or Java', need: 3 }, { skill: 'SQL', need: 2 }, { skill: 'Version control', need: 2 }, { skill: 'Problem solving', need: 3 }, { skill: 'Communication', need: 2 }],
  'Data analyst': [{ skill: 'SQL', need: 3 }, { skill: 'Statistics', need: 3 }, { skill: 'Python or Java', need: 2 }, { skill: 'Data visualisation', need: 3 }, { skill: 'Problem solving', need: 2 }, { skill: 'Communication', need: 3 }],
  'Design engineer': [{ skill: 'CAD modelling', need: 3 }, { skill: 'Thermodynamics', need: 2 }, { skill: 'Material selection', need: 2 }, { skill: 'Simulation tools', need: 3 }, { skill: 'Teamwork', need: 2 }, { skill: 'Communication', need: 2 }],
  'Business analyst': [{ skill: 'Excel and reporting', need: 3 }, { skill: 'Requirement gathering', need: 3 }, { skill: 'SQL', need: 2 }, { skill: 'Process mapping', need: 2 }, { skill: 'Presentation', need: 3 }, { skill: 'Teamwork', need: 3 }],
};
const LEVEL_WORD = ['None', 'Basic', 'Working', 'Proficient', 'Expert'];
const LEVEL_STYLE = ['text-subtle', 'bg-primary-soft text-primary', 'bg-primary/25 text-navy', 'bg-primary/60 text-primary-foreground', 'bg-primary text-primary-foreground'];
const COHORTS = ['B.Tech Computer Science, semester 7', 'B.Tech Electronics, semester 7', 'B.Tech Mechanical, semester 7', 'MBA, semester 3'];

export function SkillMatrix({ label }: CustomProps) {
  const [role, setRole] = React.useState('Software engineer');
  const [cohort, setCohort] = React.useState(COHORTS[0]);
  const skills = ROLES[role];

  const d = React.useMemo(() => {
    const r = rngFor(`skill|${role}|${cohort}`);
    const students = Array.from({ length: 12 }, () => personName(r));
    const grid = students.map(() => { const base = r.int(1, 3); return skills.map(() => Math.max(0, Math.min(4, base + r.int(-2, 1)))); });
    const ready = grid.map((row) => Math.round((row.reduce((a, v, i) => a + Math.min(v, skills[i].need), 0) / skills.reduce((a, s) => a + s.need, 0)) * 100));
    const avg = skills.map((_, i) => grid.reduce((a, row) => a + row[i], 0) / grid.length);
    return { students, grid, ready, avg };
  }, [role, cohort, skills]);

  const jobReady = d.ready.filter((x) => x >= 80).length;
  const gaps = skills.map((s, i) => ({ name: s.skill, Required: s.need, 'Cohort average': Math.round(d.avg[i] * 10) / 10 }));
  const biggest = [...gaps].sort((a, b) => a['Cohort average'] - a.Required - (b['Cohort average'] - b.Required))[0];

  return (
    <>
      <PageHeader title={label} description="Student proficiency against the skills a job role needs, to spot gaps before placement season." actions={<Button variant="outline" className="no-print" onClick={() => toast.success('Skill matrix exported', 'Excel file prepared (sample)')}><Download />Export</Button>} />
      <Card className="no-print mb-4 p-4">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Field label="Job role">{(a) => <Select {...a} value={role} onValueChange={setRole} options={Object.keys(ROLES).map((v) => ({ value: v, label: v }))} />}</Field>
          <Field label="Cohort">{(a) => <Select {...a} value={cohort} onValueChange={setCohort} options={COHORTS.map((v) => ({ value: v, label: v }))} />}</Field>
        </div>
      </Card>
      <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <MetricCard label="Students assessed" value={String(d.students.length)} />
        <MetricCard label="Job ready (80% or more)" value={`${jobReady} of ${d.students.length}`} />
        <MetricCard label="Average readiness" value={`${Math.round(d.ready.reduce((a, b) => a + b, 0) / d.ready.length)}%`} />
        <MetricCard label="Largest skill gap" value={biggest.name} hint={`Required ${biggest.Required}, average ${biggest['Cohort average']}`} />
      </div>
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,1fr)_420px]">
        <Card className="overflow-hidden">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 border-b border-border p-3 text-support text-text-secondary">
            <span className="font-medium text-navy">Proficiency</span>
            {LEVEL_WORD.map((w, i) => <span key={w} className="flex items-center gap-1.5"><span className={cn('flex size-5 items-center justify-center rounded-[4px] text-[0.6875rem] font-semibold', LEVEL_STYLE[i])}>{i}</span>{w}</span>)}
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[45rem] border-collapse text-sm">
              <thead>
                <tr className="border-b border-border bg-background text-support text-text-secondary">
                  <th scope="col" className="sticky left-0 z-10 min-w-[10.625rem] bg-background px-3 py-2.5 text-left font-medium">Student</th>
                  {skills.map((s) => <th key={s.skill} scope="col" className="px-2 py-2.5 text-center font-medium">{s.skill}<span className="block font-normal text-subtle">needs {s.need}</span></th>)}
                  <th scope="col" className="min-w-[8.75rem] px-3 py-2.5 text-left font-medium">Readiness</th>
                </tr>
              </thead>
              <tbody>
                {d.students.map((name, ri) => (
                  <tr key={ri} className="border-b border-border last:border-0">
                    <th scope="row" className="sticky left-0 z-10 bg-surface px-3 py-2 text-left font-medium">{name}</th>
                    {d.grid[ri].map((v, ci) => (
                      <td key={ci} className="px-2 py-1.5 text-center">
                        <span className={cn('mx-auto flex size-8 items-center justify-center rounded-control font-semibold tabular', LEVEL_STYLE[v], v < skills[ci].need && 'ring-1 ring-inset ring-danger/50')} title={`${LEVEL_WORD[v]}${v < skills[ci].need ? ', below the level needed' : ''}`} aria-label={`${skills[ci].skill}: ${LEVEL_WORD[v]}${v < skills[ci].need ? ', below required' : ''}`}>{v}</span>
                      </td>
                    ))}
                    <td className="px-3 py-2"><div className="flex items-center gap-2"><Progress value={d.ready[ri]} tone={d.ready[ri] >= 80 ? 'success' : d.ready[ri] >= 60 ? 'primary' : 'warning'} label={`${name} readiness`} /><span className="tabular text-support w-9 text-right">{d.ready[ri]}%</span></div></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="border-t border-border px-4 py-2.5 text-support text-text-secondary">Cells outlined in red are below the level the role needs.</p>
        </Card>
        <AnalyticsCard title="Skill gap" description="Level required by the role against the cohort average">
          <GroupedBars horizontal data={gaps} xKey="name" series={[{ key: 'Required', label: 'Required' }, { key: 'Cohort average', label: 'Cohort average' }]} height={320} />
        </AnalyticsCard>
      </div>
      <p className="mt-3 text-support text-subtle">{MOCK_NOTICE}</p>
    </>
  );
}
