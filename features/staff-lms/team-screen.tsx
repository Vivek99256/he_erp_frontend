'use client';
import * as React from 'react';
import { Card } from '@/components/ui/card';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { EmptyState } from '@/components/ui/states';
import { fetchTeam, type Named, type TeamPerson } from '@/services/staff-lms';
import { Table, Td } from '@/features/competency/shared';
import { nice } from '@/features/talent/journey-dialog';
import { byId, day, Loaded, Tiles } from './shared';

const FILTERS: [string, string, (p: TeamPerson) => boolean][] = [
  ['all', 'Everyone', () => true], ['attention', 'Needs attention', (p) => p.overdue > 0 || p.due_soon > 0], ['overdue', 'Overdue', (p) => p.overdue > 0], ['due_soon', 'Due soon', (p) => p.due_soon > 0],
  ['not_started', 'Not started', (p) => p.not_started > 0], ['in_progress', 'In progress', (p) => p.in_progress > 0], ['completed', 'Completed', (p) => p.completed > 0],
];

/** People & Competency > LMS > Team Progress. */
export function TeamScreen() {
  return <Loaded name="team" load={fetchTeam}>{(d) => <Team people={d.people} expiring={d.certificates_expiring} departments={d.departments} />}</Loaded>;
}

function Team({ people, expiring, departments }: { people: TeamPerson[]; expiring: number; departments: Named[] }) {
  const [filter, setFilter] = React.useState('all');
  const [department, setDepartment] = React.useState('0');
  const [search, setSearch] = React.useState('');
  const [open, setOpen] = React.useState<TeamPerson | null>(null);
  const inDepartment = people.filter((p) => department === '0' || String(p.department_id) === department);
  const test = FILTERS.find(([k]) => k === filter)![2];
  const rows = inDepartment.filter((p) => test(p) && p.name.toLowerCase().includes(search.trim().toLowerCase()));
  const sum = (key: 'completed' | 'in_progress' | 'not_started' | 'overdue' | 'due_soon') => inDepartment.reduce((n, p) => n + p[key], 0);

  return (
    <div className="space-y-4">
      <Tiles items={[['People', inDepartment.length], ['With learning', inDepartment.filter((p) => p.learning > 0).length], ['Not started', sum('not_started')], ['In progress', sum('in_progress')],
        ['Completed', sum('completed')], ['Overdue', sum('overdue')], ['Due in the next 7 days', sum('due_soon')], ['Certificates expiring in 30 days', expiring]]} />
      <Card className="overflow-hidden">
        <div className="flex flex-wrap items-center gap-2 border-b border-border p-3">
          <div className="min-w-52 flex-1"><Input aria-label="Search by name" placeholder="Search by name" value={search} onChange={(e) => setSearch(e.target.value)} /></div>
          <Select className="w-48" aria-label="Department" value={department} onValueChange={setDepartment} options={[{ value: '0', label: 'All departments' }, ...byId(departments)]} />
          <Select className="w-48" aria-label="Filter" value={filter} onValueChange={setFilter} options={FILTERS.map(([value, label]) => ({ value, label }))} />
        </div>
        {!rows.length ? <EmptyState title="Nobody matches" description="" /> : (
          <Table head={['Person', 'Learning', 'Completed', 'Overdue', 'Next due']}>
            {rows.slice(0, 500).map((p) => (
              <tr key={p.id}>
                <Td><button type="button" className="text-left font-medium text-primary hover:underline" onClick={() => setOpen(p)}>{p.name}</button><span className="block text-support text-text-secondary">{p.department}</span></Td>
                <Td className="tabular">{p.learning}</Td><Td className="tabular">{p.completed}</Td><Td className="tabular">{p.overdue}</Td><Td>{day(p.next_due)}</Td>
              </tr>
            ))}
          </Table>
        )}
      </Card>
      {open && (
        <Dialog open onOpenChange={(o) => !o && setOpen(null)}>
          <DialogContent size="lg" title={open.name} description={open.department ?? ''}>
            {!open.courses.length ? <EmptyState title="No learning" description="Assign a course from Assignments." /> : (
              <div className="max-h-[60vh] overflow-y-auto">
                {open.courses.map((c, i) => <div key={i} className="flex justify-between gap-3 border-b border-border py-2"><span>{c.course}</span><span className="text-support text-text-secondary">{nice(c.status)} · {c.percent}%{c.due_date ? ` · due ${day(c.due_date)}` : ''}{c.overdue ? ' · overdue' : ''}</span></div>)}
              </div>
            )}
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
}
