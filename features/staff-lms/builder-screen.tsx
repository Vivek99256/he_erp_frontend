'use client';
import * as React from 'react';
import { useQuery } from '@tanstack/react-query';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { ConfirmDialog } from '@/components/ui/dialog';
import { Select } from '@/components/ui/select';
import { EmptyState } from '@/components/ui/states';
import { fetchBuilder, fetchCourses, lmsDelete, lmsPost, lmsPut, lmsSave, type Builder, type Course, type Named } from '@/services/staff-lms';
import { Loading } from '@/features/competency/shared';
import { nice } from '@/features/talent/journey-dialog';
import { RecordForm, type FormField } from '@/features/talent/record-form';
import { courseFields } from './course-fields';
import { byId, choices, Loaded, useLmsRun } from './shared';

/** People & Competency > LMS > Course Builder. */
export function BuilderScreen() {
  return <Loaded name="courses" load={fetchCourses}>{(d) => <Pick courses={d.courses} departments={d.departments} />}</Loaded>;
}

function Pick({ courses, departments }: { courses: Course[]; departments: Named[] }) {
  const run = useLmsRun();
  const [id, setId] = React.useState('0');
  const [adding, setAdding] = React.useState(false);
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2">
        <div className="min-w-64"><Select aria-label="Course" value={id} onValueChange={setId} options={[{ value: '0', label: 'Choose a course' }, ...byId(courses)]} /></div>
        <Button onClick={() => setAdding(true)}><Plus />New course</Button>
      </div>
      {id === '0' ? <Card><EmptyState title="Choose a course" description="Or create one, then add modules, lessons and a quiz." /></Card> : <Course key={id} id={Number(id)} departments={departments} />}
      {adding && <RecordForm title="New course" fields={courseFields(departments)} initial={{ status: 'active', enrollment_rule: 'open', certificate_enabled: 1, passing_score: 80, sessions_count: 1, is_mandatory: 0 }}
        onClose={() => setAdding(false)} onSave={(values) => run(async () => lmsPost('courses', await values()))} />}
    </div>
  );
}

type Edit = { title: string; path: string; id: number | null; fields: FormField[]; initial?: Record<string, unknown>; body?: (v: Record<string, unknown>) => Record<string, unknown> };

function Course({ id, departments }: { id: number; departments: Named[] }) {
  const q = useQuery({ queryKey: ['live', 'staff-lms', 'builder', id], queryFn: () => fetchBuilder(id) });
  const run = useLmsRun();
  const [edit, setEdit] = React.useState<Edit | null>(null);
  const [gone, setGone] = React.useState<{ what: string; path: string } | null>(null);
  if (!q.data) return <Loading />;
  const data: Builder = q.data;
  const published = !!data.course.published_at;

  const part = (kind: 'modules' | 'lessons' | 'questions', rowId: number | null) => (rowId ? `courses/parts/${kind}` : `courses/${id}/${kind}`);
  const editModule = (m?: { id: number; title: string }) => setEdit({ title: m ? 'Edit module' : 'New module', path: part('modules', m?.id ?? null), id: m?.id ?? null, initial: m, fields: [{ key: 'title', label: 'Module name', required: true }] });
  const lessonFields: FormField[] = [
    { key: 'title', label: 'Lesson name', required: true },
    { key: 'kind', label: 'Content', type: 'select', required: true, options: choices(['video', 'pdf', 'slides', 'document', 'image', 'link'], nice) },
    { key: 'url', label: 'Web address (https://…)' }, { key: 'sort_order', label: 'Order', type: 'number' }, { key: 'description', label: 'Description', type: 'area' },
  ];
  // Options are typed one per line; a leading * marks a correct one.
  const editQuestion = (x?: Builder['questions'][number]) => setEdit({
    title: x ? 'Edit question' : 'New question', path: part('questions', x?.id ?? null), id: x?.id ?? null,
    initial: x ? { title: x.title, marks: x.marks, lines: x.options.map((o) => `${o.correct ? '*' : ''}${o.text}`).join('\n') } : { marks: 1 },
    fields: [{ key: 'title', label: 'Question', type: 'area', required: true }, { key: 'marks', label: 'Marks', type: 'number', required: true },
      { key: 'lines', label: 'Options, one per line. Put * before each correct one.', type: 'area', required: true }],
    body: (v) => ({ title: v.title, marks: v.marks, options: String(v.lines ?? '').split('\n').map((l) => l.trim()).filter(Boolean).map((l) => ({ text: l.replace(/^\*\s*/, ''), correct: l.startsWith('*') })) }),
  });
  const actions = (what: string, onEdit: () => void, path: string) => (
    <span className="whitespace-nowrap">
      <Button variant="ghost" size="icon-sm" aria-label={`Edit ${what}`} onClick={onEdit}><Pencil /></Button>
      <Button variant="ghost" size="icon-sm" aria-label={`Delete ${what}`} onClick={() => setGone({ what, path })}><Trash2 /></Button>
    </span>
  );

  return (
    <>
      <Card className="flex flex-wrap items-center gap-2 p-4">
        <h2 className="mr-auto font-semibold text-navy">{data.course.title} <Badge variant={published ? 'success' : 'warning'}>{published ? 'Published' : 'Draft'}</Badge></h2>
        <Button variant="outline" onClick={() => setEdit({ title: 'Course details', path: 'courses', id, fields: courseFields(departments), initial: data.course })}><Pencil />Details</Button>
        <Button variant={published ? 'outline' : 'primary'} onClick={() => run(() => lmsPost(`courses/${id}/publish`, { published: !published }))}>{published ? 'Move to draft' : 'Publish'}</Button>
      </Card>
      <Card className="p-4">
        <div className="flex items-center justify-between gap-2"><h3 className="font-semibold text-navy">Modules and lessons</h3><Button variant="outline" onClick={() => editModule()}><Plus />Module</Button></div>
        {!data.modules.length && <p className="pt-2 text-support text-text-secondary">Add a module, then its lessons.</p>}
        {data.modules.map((m) => (
          <div key={m.id} className="mt-3 rounded-control border border-border">
            <div className="flex items-center gap-2 border-b border-border px-3 py-1.5">
              <span className="mr-auto font-medium">{m.title}</span>
              <Button variant="ghost" onClick={() => setEdit({ title: 'New lesson', path: part('lessons', null), id: null, fields: lessonFields, initial: { kind: 'link' }, body: (v) => ({ ...v, module_id: m.id }) })}><Plus />Lesson</Button>
              {actions(m.title, () => editModule(m), `courses/parts/modules/${m.id}`)}
            </div>
            {m.lessons.map((l) => (
              <div key={l.id} className="flex items-center gap-2 px-3 py-1.5">
                <Badge variant="neutral">{nice(l.kind)}</Badge><span className="mr-auto">{l.title}</span>
                {actions(l.title, () => setEdit({ title: 'Edit lesson', path: part('lessons', l.id), id: l.id, fields: lessonFields, initial: l, body: (v) => ({ ...v, module_id: m.id }) }), `courses/parts/lessons/${l.id}`)}
              </div>
            ))}
          </div>
        ))}
      </Card>
      <Card className="p-4">
        <div className="flex items-center justify-between gap-2"><h3 className="font-semibold text-navy">Quiz</h3><Button variant="outline" onClick={() => editQuestion()}><Plus />Question</Button></div>
        {!data.questions.length && <p className="pt-2 text-support text-text-secondary">Without questions, finishing the lessons completes the course.</p>}
        {data.questions.map((x, i) => (
          <div key={x.id} className="flex items-start gap-2 border-b border-border py-2 last:border-0">
            <div className="mr-auto"><p>{i + 1}. {x.title} <span className="text-support text-text-secondary">({x.marks})</span></p>
              <p className="text-support text-text-secondary">{x.options.map((o) => (o.correct ? `✓ ${o.text}` : o.text)).join(' · ')}</p></div>
            {actions(`question ${i + 1}`, () => editQuestion(x), `courses/parts/questions/${x.id}`)}
          </div>
        ))}
      </Card>
      {edit && <RecordForm title={edit.title} fields={edit.fields} initial={edit.initial} onClose={() => setEdit(null)}
        onSave={(values) => run(async () => { const v = await values(); const body = edit.body ? edit.body(v) : v; return edit.id ? lmsPut(`${edit.path}/${edit.id}`, body) : lmsSave(edit.path, null, body); })} />}
      <ConfirmDialog open={!!gone} onOpenChange={(o) => !o && setGone(null)} destructive title="Delete this?" description={gone?.what ?? ''} confirmLabel="Delete"
        onConfirm={async () => { if (gone && await run(() => lmsDelete(gone.path))) setGone(null); }} />
    </>
  );
}
