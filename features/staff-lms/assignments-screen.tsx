'use client';
import * as React from 'react';
import { Check, Download, Trash2, Upload, UserPlus, X } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { EmptyState } from '@/components/ui/states';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { fetchAssignments, lmsDelete, lmsPost } from '@/services/staff-lms';
import { downloadCsv } from '@/features/competency/csv';
import { PeoplePicker, Table, Td } from '@/features/competency/shared';
import { nice } from '@/features/talent/journey-dialog';
import { RecordForm } from '@/features/talent/record-form';
import { byId, day, Loaded, Tiles, useLmsRun } from './shared';

type Data = Awaited<ReturnType<typeof fetchAssignments>>;
const QUICK: [string, (r: Data['rows'][number]) => boolean][] = [
  ['All', () => true], ['Overdue', (r) => r.overdue], ['Due today', (r) => r.due_date === new Date().toLocaleDateString('en-CA') && r.status !== 'completed'],
  ['Not started', (r) => r.status === 'enrolled'], ['In progress', (r) => r.status === 'in-progress'], ['Completed', (r) => r.status === 'completed'],
];

/** People & Competency > LMS > Assignments. */
export function AssignmentsScreen() {
  return <Loaded name="assignments" load={fetchAssignments}>{(d) => <View data={d} />}</Loaded>;
}

function View({ data }: { data: Data }) {
  const run = useLmsRun();
  const [quick, setQuick] = React.useState('All');
  const [search, setSearch] = React.useState('');
  const [department, setDepartment] = React.useState('0');
  const [picked, setPicked] = React.useState<number[]>([]);
  const [assigning, setAssigning] = React.useState(false);
  const [marking, setMarking] = React.useState(false);
  const [course, setCourse] = React.useState('0');
  const [type, setType] = React.useState('mandatory');
  const [due, setDue] = React.useState('');
  const approved = data.rows.filter((r) => r.approval_status === 'approved');
  const pending = data.rows.filter((r) => r.approval_status === 'pending');
  const test = QUICK.find(([k]) => k === quick)![1];
  const rows = approved.filter((r) => test(r) && (department === '0' || String(r.department_id) === department) && `${r.learner} ${r.course}`.toLowerCase().includes(search.trim().toLowerCase()));
  const departmentName = new Map(data.departments.map((d) => [d.id, d.name]));

  return (
    <div className="space-y-4">
      <Tiles items={[['Total assigned', approved.length], ['Overdue', approved.filter((r) => r.overdue).length], ['Pending approval', pending.length], ['Completed', approved.filter((r) => r.status === 'completed').length]]} />
      <Tabs defaultValue="queue">
        <TabsList><TabsTrigger value="queue">Assignment queue</TabsTrigger><TabsTrigger value="approvals">Approval queue ({pending.length})</TabsTrigger></TabsList>
        <TabsContent value="queue">
          <Card className="overflow-hidden">
            <div className="flex flex-wrap items-center gap-2 border-b border-border p-3">
              <div className="min-w-52 flex-1"><Input aria-label="Search learner or course" placeholder="Search learner or course" value={search} onChange={(e) => setSearch(e.target.value)} /></div>
              <Select className="w-48" aria-label="Quick filter" value={quick} onValueChange={setQuick} options={QUICK.map(([k]) => ({ value: k, label: k }))} />
              <Select className="w-48" aria-label="Department" value={department} onValueChange={setDepartment} options={[{ value: '0', label: 'All departments' }, ...byId(data.departments)]} />
              <Button variant="outline" disabled={!rows.length} onClick={() => downloadCsv('assignments.csv', ['Learner', 'Course', 'Type', 'Status', 'Progress', 'Start', 'Due', 'Assigned by'],
                rows.map((r) => [r.learner, r.course, r.assignment_type, nice(r.status), `${r.percent}%`, r.started_at as string, r.due_date, r.assigned_by_name]))}><Download />Export</Button>
              {picked.length > 0 && <Button variant="outline" onClick={() => setMarking(true)}><Upload />Change status ({picked.length})</Button>}
              <Button onClick={() => setAssigning(true)}><UserPlus />Assign learning</Button>
            </div>
            {!rows.length ? <EmptyState title="No assignments" description="Assign a course to people." /> : (
              <Table head={['', 'Learner', 'Course', 'Due date', 'Progress', 'Status', 'Assigned by', 'Actions']}>
                {rows.slice(0, 500).map((r) => (
                  <tr key={r.id}>
                    <Td><input type="checkbox" aria-label={`Select ${r.learner}, ${r.course}`} disabled={r.status === 'completed'} checked={picked.includes(r.id)} onChange={(e) => setPicked((s) => (e.target.checked ? [...s, r.id] : s.filter((x) => x !== r.id)))} /></Td>
                    <Td><span className="font-medium text-navy">{r.learner}</span></Td>
                    <Td>{r.course}{r.assignment_type && <span className="block text-support text-text-secondary">{nice(r.assignment_type)}</span>}</Td>
                    <Td>{day(r.due_date)}</Td>
                    <Td className="tabular">{r.percent}%</Td>
                    <Td><Badge variant={r.overdue ? 'danger' : r.status === 'completed' ? 'success' : 'neutral'}>{r.overdue ? 'Overdue' : r.status === 'enrolled' ? 'Not started' : nice(r.status)}</Badge></Td>
                    <Td>{r.assigned_by_name ?? 'Self'}</Td>
                    <Td>{r.status === 'enrolled' && <Button variant="ghost" size="icon-sm" aria-label={`Remove ${r.course} from ${r.learner}`} onClick={() => run(() => lmsDelete(`assignments/${r.id}`))}><Trash2 /></Button>}</Td>
                  </tr>
                ))}
              </Table>
            )}
          </Card>
        </TabsContent>
        <TabsContent value="approvals">
          <Card className="overflow-hidden">
            {!pending.length ? <EmptyState title="Nothing waiting" description="Requests for approval-only courses show here." /> : (
              <Table head={['Learner', 'Course', 'Actions']}>
                {pending.map((r) => (
                  <tr key={r.id}>
                    <Td><span className="font-medium text-navy">{r.learner}</span></Td><Td>{r.course}</Td>
                    <Td className="whitespace-nowrap">
                      <Button variant="ghost" size="icon-sm" aria-label={`Approve ${r.learner}`} onClick={() => run(() => lmsPost('assignments/review', { ids: [r.id], action: 'approve' }))}><Check /></Button>
                      <Button variant="ghost" size="icon-sm" aria-label={`Reject ${r.learner}`} onClick={() => run(() => lmsPost('assignments/review', { ids: [r.id], action: 'reject' }))}><X /></Button>
                    </Td>
                  </tr>
                ))}
              </Table>
            )}
          </Card>
        </TabsContent>
      </Tabs>
      {assigning && <PeoplePicker title="Assign learning" description="Choose the course and the people." onClose={() => setAssigning(false)}
        people={data.staff.map((s) => ({ id: s.id, name: s.name, employee_no: null, jobrole: null, department: departmentName.get(s.department_id ?? 0) ?? null }))}
        footer={(
          <div className="grid gap-3 sm:grid-cols-3">
            <Field label="Course" required>{(f) => <Select {...f} value={course} onValueChange={setCourse} options={[{ value: '0', label: 'Choose' }, ...byId(data.courses)]} />}</Field>
            <Field label="Type">{(f) => <Select {...f} value={type} onValueChange={setType} options={[{ value: 'mandatory', label: 'Mandatory' }, { value: 'optional', label: 'Optional' }]} />}</Field>
            <Field label="Due date">{(f) => <Input {...f} type="date" value={due} onChange={(e) => setDue(e.target.value)} />}</Field>
          </div>
        )}
        onSave={async (user_ids) => { if (await run(() => lmsPost('assignments', { course_id: Number(course), user_ids, assignment_type: type, due_date: due || null }))) setAssigning(false); }} />}
      {marking && <RecordForm title={`Change status of ${picked.length}`} description="Use this for learning done outside the course." onClose={() => setMarking(false)} initial={{ status: 'completed' }}
        fields={[{ key: 'status', label: 'Status', type: 'select', required: true, options: [{ value: 'in-progress', label: 'In progress' }, { value: 'completed', label: 'Completed' }] }, { key: 'reason', label: 'Reason (at least 5 letters)', type: 'area', required: true }]}
        onSave={(values) => run(async () => { const r = await lmsPost('assignments/status', { ...(await values()), ids: picked }); setPicked([]); return r; })} />}
    </div>
  );
}
