'use client';
import * as React from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { toast } from '@/stores/toast-store';
import { AcademicScopeSelects, EMPTY_ACADEMIC_SCOPE, type AcademicScopeValue } from '@/components/filters/academic-scope-selects';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { RadioGroup, RadioGroupItem } from '@/components/ui/checkbox';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { Field } from '@/components/ui/field';
import { Input, SearchInput } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { EmptyState } from '@/components/ui/states';
import { fetchStudentRecord, fetchStudents, saveAspiration, searchOccupations, type Certainty, type StudentRecord } from '@/services/career';
import { Loaded, useCareer } from './shared';

/** HE staff sign in (students do not), so a student is picked first: Section > Semester > Division, or by name. */
export function WithStudent({ children }: { children: (record: StudentRecord) => React.ReactNode }) {
  const [scope, setScope] = React.useState<AcademicScopeValue>(EMPTY_ACADEMIC_SCOPE);
  const [text, setText] = React.useState('');
  const [id, setId] = React.useState(0);
  const q = React.useDeferredValue(text.trim());
  const search = scope.standardId ? { standard_id: scope.standardId, division_id: scope.divisionId, q } : { q };
  const can = !!scope.standardId || q.length >= 2;
  const students = useCareer(['students', search], () => fetchStudents(search), can);
  const record = useCareer(['student', id], () => fetchStudentRecord(id), id > 0);

  return (
    <div className="space-y-4">
      <Card>
        <CardContent className="grid gap-3 pt-5 sm:grid-cols-2 xl:grid-cols-5">
          <AcademicScopeSelects value={scope} onChange={(next) => { setScope(next); setId(0); }} />
          <Field label="Search">{(a) => <SearchInput {...a} placeholder="Name or enrollment no." value={text} onChange={(e) => { setText(e.target.value); setId(0); }} onClear={() => { setText(''); setId(0); }} />}</Field>
          <Field label="Student" required helper={students.error?.message ?? (can && students.data?.length === 0 ? 'No students found.' : undefined)}>
            {(a) => (
              <Select {...a} value={id ? String(id) : ''} onValueChange={(v) => setId(Number(v))} disabled={!can || !students.data?.length}
                placeholder={!can ? 'Choose a semester' : students.isFetching ? 'Loading...' : 'Select student'}
                options={(students.data ?? []).map((s) => ({ value: String(s.id), label: [s.roll_no, s.name, s.enrollment_no].filter(Boolean).join(' · ') }))} />
            )}
          </Field>
        </CardContent>
      </Card>
      {id ? <Loaded query={record}>{(data) => <React.Fragment key={id}>{children(data)}</React.Fragment>}</Loaded>
        : <Card><EmptyState title="Select a student" description="Career answers are kept for each student." /></Card>}
    </div>
  );
}

const OPTIONS: { value: Certainty; label: string; score: number }[] = [
  { value: 'not_sure', label: 'Not sure', score: 0.3 },
  { value: 'somewhat_sure', label: 'Somewhat sure', score: 0.6 },
  { value: 'very_sure', label: 'Very sure', score: 0.9 },
];

export function certaintyLabel(score: string | number | null | undefined) {
  if (score == null || score === '') return '';
  const n = Number(score);
  return OPTIONS.reduce((best, o) => (Math.abs(o.score - n) < Math.abs(best.score - n) ? o : best)).label;
}

export function CertaintyCard({ record }: { record: StudentRecord }) {
  const [open, setOpen] = React.useState(false);
  const current = record.aspiration;
  return (
    <Card>
      <CardHeader className="flex-col gap-0.5">
        <CardTitle>Career certainty</CardTitle>
        <CardDescription>Step 1 of 4 · {record.student.name}</CardDescription>
      </CardHeader>
      <CardContent className="space-y-3 text-sm">
        {current ? (
          <div className="space-y-1">
            <p><span className="text-text-secondary">Said: </span><span className="font-medium">{current.occupation_name || current.expectation_age_30}</span></p>
            <p><span className="text-text-secondary">How sure: </span>{certaintyLabel(current.certainty)}</p>
            {current.parent_occupation_name && <p><span className="text-text-secondary">Family expects: </span>{current.parent_occupation_name}</p>}
          </div>
        ) : (
          <p className="leading-6 text-text-secondary">Name and investigate an occupation you may want at age 30. Career certainty creates a clear starting point for exploration.</p>
        )}
        <Button variant={current ? 'outline' : 'primary'} onClick={() => setOpen(true)}>{current ? 'Update answer' : 'Start'}</Button>
      </CardContent>
      <Dialog open={open} onOpenChange={setOpen}>
        {open && <CertaintyForm studentId={record.student.id} onDone={() => setOpen(false)} />}
      </Dialog>
    </Card>
  );
}

function CertaintyForm({ studentId, onDone }: { studentId: number; onDone: () => void }) {
  const client = useQueryClient();
  const occupations = useCareer(['search', ''], () => searchOccupations(''));
  const [job, setJob] = React.useState('');
  const [parent, setParent] = React.useState('');
  const [certainty, setCertainty] = React.useState<Certainty | ''>('');
  const [error, setError] = React.useState('');
  const [saving, setSaving] = React.useState(false);
  const listId = React.useId();
  const match = (typed: string) => occupations.data?.find((o) => o.title.toLowerCase() === typed.trim().toLowerCase());

  async function submit() {
    if (!job.trim()) return setError('Enter the job expected at age 30: choose one or type your own.');
    if (!certainty) return setError('Select how sure you are.');
    setSaving(true);
    setError('');
    try {
      const own = match(job);
      const family = match(parent);
      await saveAspiration(studentId, {
        occupation_id: own?.onetsoc_code, occupation_name: own?.title, expectation_age_30: job.trim(), certainty,
        parent_occupation_id: family?.onetsoc_code, parent_occupation_name: family?.title ?? (parent.trim() || undefined),
      });
      await client.invalidateQueries({ queryKey: ['live', 'career'], predicate: (q) => q.queryKey.includes('student') });
      toast.success('Saved');
      onDone();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not save the answer.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <DialogContent title="Career certainty" description="Three quick questions. There is no right answer."
      footer={<><Button variant="outline" onClick={onDone}>Cancel</Button><Button loading={saving} onClick={() => void submit()}>Save</Button></>}>
      <div className="space-y-4">
        {error && <p role="alert" className="text-sm text-danger-fg">{error}</p>}
        <datalist id={listId}>{occupations.data?.map((o) => <option key={o.onetsoc_code} value={o.title} />)}</datalist>
        <Field label="What job do you expect to have at age 30?" required>{(a) => <Input {...a} list={listId} maxLength={191} value={job} onChange={(e) => setJob(e.target.value)} placeholder="Choose from the list or type your own answer" />}</Field>
        <div>
          <p className="mb-1.5 text-sm font-medium">How sure are you?</p>
          <RadioGroup value={certainty} onValueChange={(v) => setCertainty(v as Certainty)} className="space-y-1.5">
            {OPTIONS.map((o) => <label key={o.value} className="flex items-center gap-2 text-sm"><RadioGroupItem value={o.value} />{o.label}</label>)}
          </RadioGroup>
        </div>
        <Field label="What job does your family expect for you? (optional)">{(a) => <Input {...a} list={listId} maxLength={191} value={parent} onChange={(e) => setParent(e.target.value)} placeholder="Choose from the list or type your own answer" />}</Field>
      </div>
    </DialogContent>
  );
}
