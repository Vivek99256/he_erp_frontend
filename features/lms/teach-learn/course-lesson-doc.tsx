'use client';
import * as React from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ChevronDown, ChevronRight, Pencil, Plus, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Field } from '@/components/ui/field';
import { Input, Textarea } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { EmptyState, ErrorState } from '@/components/ui/states';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { CheckList, run } from '@/features/exam/common';
import { ConfirmDelete } from '@/features/transport/master-screen';
import { useLive } from '@/hooks/use-live';
import { deleteLessonDoc, fetchLessonDoc, fetchLessonDocLookups, saveLessonDoc, type LessonDay, type LessonDoc, type LessonDocLookups } from '@/services/lms-course';
import type { Course } from '@/services/lms';

/** The lesson plan document of a chapter or one of its topics, with its day-wise planning. */

type PickKey = 'classroomactivity' | 'selfstudyactivity' | 'assessmentactivity';
type FieldDef = { key: string; label: string; required?: boolean; short?: boolean; pick?: PickKey };

const SECTIONS: { id: string; title: string; fields: FieldDef[] }[] = [
  { id: 'summary', title: 'Summary', fields: [
    { key: 'teachingtime', label: 'Teaching time', short: true }, { key: 'assessmenttime', label: 'Assessment time', short: true }, { key: 'learningtime', label: 'Learning time', short: true },
    { key: 'assessmentqualifying', label: 'Assessment qualifying' },
  ] },
  { id: 'teaching', title: 'Teaching', fields: [
    { key: 'focauspoint', label: 'Focus point', required: true }, { key: 'pedagogicalprocess', label: 'Pedagogical process', required: true }, { key: 'resource', label: 'Resource', required: true },
    { key: 'classroompresentation', label: 'Classroom presentation', required: true }, { key: 'classroomdiversity', label: 'Classroom diversity', required: true },
    { key: 'classroomactivity', label: 'Classroom activity', pick: 'classroomactivity' },
  ] },
  { id: 'learning', title: 'Learning', fields: [
    { key: 'prerequisite', label: 'Prerequisite' }, { key: 'learningobjective', label: 'Learning objective' }, { key: 'learningknowledge', label: 'Outcome: knowledge' }, { key: 'learningskill', label: 'Outcome: skill' },
    { key: 'selfstudyhomework', label: 'Self-study and homework' }, { key: 'selfstudyactivity', label: 'Self-study material', pick: 'selfstudyactivity' },
    { key: 'assessment', label: 'Assessment' }, { key: 'assessmentactivity', label: 'Question papers', pick: 'assessmentactivity' },
  ] },
  { id: 'map', title: 'Map and alignment', fields: [
    { key: 'hardword', label: 'Hard words' }, { key: 'tagmetatag', label: 'Tags' }, { key: 'valueintegration', label: 'Value integration' }, { key: 'globalconnection', label: 'Global connection' },
    { key: 'crosscurriculum', label: 'Cross curriculum' }, { key: 'sel', label: 'Social and emotional learning' }, { key: 'stem', label: 'STEM' }, { key: 'vocationaltraining', label: 'Vocational training' },
    { key: 'simulation', label: 'Simulation' }, { key: 'games', label: 'Games' }, { key: 'activities', label: 'Activities' }, { key: 'reallifeapplication', label: 'Real life application' },
  ] },
];

const DAY_FIELDS: FieldDef[] = [
  { key: 'duringcontent', label: 'During content' }, { key: 'learningobjective', label: 'Learning objective' }, { key: 'learningoutcome', label: 'Learning outcome' },
  { key: 'pedagogicalprocess', label: 'Pedagogical process' }, { key: 'resource', label: 'Resource' }, { key: 'closure', label: 'Closure' }, { key: 'assessmentqualifying', label: 'Assessment qualifying' },
  { key: 'selfstudyhomework', label: 'Self-study and homework' }, { key: 'selfstudyactivity', label: 'Self-study material', pick: 'selfstudyactivity' },
  { key: 'assessment', label: 'Assessment' }, { key: 'assessmentactivity', label: 'Question papers', pick: 'assessmentactivity' },
];

const emptyDay = (): LessonDay => ({ topicname: '', classtime: '', duringcontent: '', learningobjective: '', learningoutcome: '', pedagogicalprocess: '', resource: '', closure: '', assessmentqualifying: '', selfstudyhomework: '', assessment: '', selfstudyactivity: [], assessmentactivity: [] });
const emptyDoc = (): LessonDoc => ({ numberofperiod: null, days: [], classroomactivity: [], selfstudyactivity: [], assessmentactivity: [] });
const textOf = (row: object, key: string) => String((row as Record<string, unknown>)[key] ?? '');
const idsOf = (row: object, key: PickKey) => ((row as Record<string, unknown>)[key] as number[] | undefined) ?? [];

type Options = Record<PickKey, { id: number; name: string }[]>;

function Value({ def, row, options }: { def: FieldDef; row: object; options: Options }) {
  const text = def.pick ? idsOf(row, def.pick).map((id) => options[def.pick!].find((o) => o.id === id)?.name).filter(Boolean).join(', ') : textOf(row, def.key);
  return (
    <div>
      <dt className="text-support font-semibold text-text-secondary">{def.label}</dt>
      <dd className="whitespace-pre-line text-sm text-foreground">{text || '-'}</dd>
    </div>
  );
}

function Inputs({ fields, row, options, onChange }: { fields: FieldDef[]; row: object; options: Options; onChange: (key: string, value: string | number[]) => void }) {
  return (
    <div className="grid gap-3 md:grid-cols-2">
      {fields.map((f) => f.pick ? (
        <CheckList key={f.key} label={`${f.label} (up to 15)`} items={options[f.pick]} selected={idsOf(row, f.pick)} onChange={(ids) => onChange(f.key, ids.slice(0, 15))} />
      ) : (
        <Field key={f.key} label={f.label} required={f.required}>
          {(a) => f.short
            ? <Input {...a} maxLength={50} value={textOf(row, f.key)} onChange={(e) => onChange(f.key, e.target.value)} />
            : <Textarea {...a} rows={3} maxLength={5000} value={textOf(row, f.key)} onChange={(e) => onChange(f.key, e.target.value)} />}
        </Field>
      ))}
    </div>
  );
}

function Editor({ initial, options, saving, onCancel, onSave }: { initial: LessonDoc; options: Options; saving: boolean; onCancel: () => void; onSave: (doc: LessonDoc) => void }) {
  const [doc, setDoc] = React.useState(initial);
  const [tab, setTab] = React.useState('summary');
  const [errors, setErrors] = React.useState<string>('');
  const set = (key: string, value: unknown) => { setDoc((d) => ({ ...d, [key]: value })); setErrors(''); };
  const setDay = (i: number, key: string, value: unknown) => set('days', doc.days.map((d, n) => (n === i ? { ...d, [key]: value } : d)));

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!doc.numberofperiod || doc.numberofperiod < 1) { setTab('summary'); setErrors('Enter the number of periods.'); return; }
    const missing = SECTIONS[1].fields.find((f) => f.required && !textOf(doc, f.key).trim());
    if (missing) { setTab('teaching'); setErrors(`Fill in "${missing.label}".`); return; }
    if (doc.days.some((d) => !d.topicname.trim())) { setTab('days'); setErrors('Give every day a topic.'); return; }
    onSave(doc);
  };

  return (
    <Card className="p-4">
      <form onSubmit={submit} noValidate>
        <Tabs value={tab} onValueChange={setTab}>
          <TabsList className="flex-wrap">
            {[...SECTIONS.slice(0, 3), { id: 'days', title: `Day planning (${doc.days.length})` }, SECTIONS[3]].map((s) => <TabsTrigger key={s.id} value={s.id}>{s.title}</TabsTrigger>)}
          </TabsList>
          {SECTIONS.map((s) => (
            <TabsContent key={s.id} value={s.id} className="space-y-3">
              {s.id === 'summary' && (
                <Field label="Number of periods" required className="max-w-xs">{(a) => <Input {...a} type="number" min={1} max={200} value={doc.numberofperiod ?? ''} onChange={(e) => set('numberofperiod', e.target.value === '' ? null : Number(e.target.value))} />}</Field>
              )}
              <Inputs fields={s.fields} row={doc} options={options} onChange={set} />
            </TabsContent>
          ))}
          <TabsContent value="days" className="space-y-3">
            {doc.days.map((d, i) => (
              <div key={i} className="space-y-3 rounded-card border border-border p-3">
                <div className="flex items-center justify-between gap-2">
                  <p className="font-semibold text-navy">Day {i + 1}</p>
                  <Button type="button" size="sm" variant="ghost" onClick={() => set('days', doc.days.filter((_, n) => n !== i))}><Trash2 className="size-3.5 text-danger" />Remove day</Button>
                </div>
                <div className="grid gap-3 md:grid-cols-2">
                  <Field label="Topic" required>{(a) => <Input {...a} maxLength={150} value={d.topicname} onChange={(e) => setDay(i, 'topicname', e.target.value)} />}</Field>
                  <Field label="Class time">{(a) => <Input {...a} maxLength={50} value={d.classtime} onChange={(e) => setDay(i, 'classtime', e.target.value)} />}</Field>
                </div>
                <Inputs fields={DAY_FIELDS} row={d} options={options} onChange={(k, v) => setDay(i, k, v)} />
              </div>
            ))}
            <Button type="button" variant="outline" disabled={doc.days.length >= 60} onClick={() => set('days', [...doc.days, emptyDay()])}><Plus aria-hidden />Add day</Button>
          </TabsContent>
        </Tabs>
        {errors && <p role="alert" className="mt-3 text-sm font-medium text-danger">{errors}</p>}
        <div className="mt-4 flex justify-end gap-2 border-t border-border pt-3">
          <Button type="button" variant="outline" onClick={onCancel}>Cancel</Button>
          <Button type="submit" loading={saving}>Save lesson plan</Button>
        </div>
      </form>
    </Card>
  );
}

const WHOLE = '0';

export function LessonDocument({ course, canEdit }: { course: Course; canEdit: boolean }) {
  const { ready, syear } = useLive();
  const qc = useQueryClient();
  const key = { standard_id: course.standard_id, subject_id: course.subject_id };
  const lk = useQuery({ queryKey: ['live', 'lms-lesson-docs', key], queryFn: () => fetchLessonDocLookups(key), enabled: ready });
  const [picked, setPicked] = React.useState('');
  const [topic, setTopic] = React.useState(WHOLE);
  const [editing, setEditing] = React.useState(false);
  const [saving, setSaving] = React.useState(false);
  const [removing, setRemoving] = React.useState(false);
  const [open, setOpen] = React.useState<number[]>([0]);
  const chapters: LessonDocLookups['chapters'] = lk.data?.chapters ?? [];
  // start on the first chapter that is already planned
  const chapterId = picked || String((chapters.find((c) => c.planned.length) ?? chapters[0])?.id ?? '');
  const chapter = chapters.find((c) => String(c.id) === chapterId);
  const q = useQuery({ queryKey: ['live', 'lms-lesson-doc', syear, chapterId, topic], queryFn: () => fetchLessonDoc(Number(chapterId), Number(topic) || undefined), enabled: ready && !!chapterId });
  React.useEffect(() => { setEditing(false); setOpen([0]); }, [chapterId, topic]);

  if (!ready || lk.isLoading) return <Skeleton className="h-72" />;
  if (lk.error) return <Card><ErrorState description={(lk.error as Error).message} onRetry={() => lk.refetch()} /></Card>;
  if (!chapters.length) return <Card><EmptyState title="No chapters" description="Add chapters to this course before planning lessons." /></Card>;

  const options: Options = {
    classroomactivity: (lk.data!.contents).filter((c) => String(c.chapter_id) === chapterId).map((c) => ({ id: c.id, name: c.title })),
    selfstudyactivity: (lk.data!.contents).filter((c) => String(c.chapter_id) === chapterId).map((c) => ({ id: c.id, name: c.title })),
    assessmentactivity: lk.data!.papers.map((p) => ({ id: p.id, name: p.title })),
  };
  const doc = q.data;

  const save = async (next: LessonDoc) => {
    setSaving(true);
    const ok = await run(() => saveLessonDoc(Number(chapterId), { ...next, topic_id: Number(topic) || null }), qc, ['lms-lesson-doc', 'lms-lesson-docs'], 'Saved');
    setSaving(false);
    if (ok) setEditing(false);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="grid flex-1 gap-3 sm:max-w-2xl sm:grid-cols-2">
          <Field label="Chapter">{(a) => <Select {...a} value={chapterId} onValueChange={(v) => { setPicked(v); setTopic(WHOLE); }} options={chapters.map((c) => ({ value: String(c.id), label: c.planned.length ? `${c.name} (planned)` : c.name }))} />}</Field>
          <Field label="Topic">{(a) => <Select {...a} value={topic} onValueChange={setTopic} options={[{ value: WHOLE, label: 'Whole chapter' }, ...(chapter?.topics ?? []).map((t) => ({ value: String(t.id), label: chapter?.planned.includes(t.id) ? `${t.name} (planned)` : t.name }))]} />}</Field>
        </div>
        {canEdit && !editing && q.isSuccess && (
          <div className="flex gap-2">
            {doc && <Button variant="outline" onClick={() => setRemoving(true)}><Trash2 aria-hidden />Delete</Button>}
            <Button onClick={() => setEditing(true)}>{doc ? <><Pencil aria-hidden />Edit plan</> : <><Plus aria-hidden />Create plan</>}</Button>
          </div>
        )}
      </div>

      {q.isLoading ? <Skeleton className="h-72" /> : q.error ? <Card><ErrorState description={(q.error as Error).message} onRetry={() => q.refetch()} /></Card>
        : editing ? <Editor key={`${chapterId}-${topic}`} initial={doc ?? emptyDoc()} options={options} saving={saving} onCancel={() => setEditing(false)} onSave={save} />
        : !doc ? <Card><EmptyState title="No lesson plan yet" description={canEdit ? 'Use Create plan to write one for this chapter or topic.' : 'No plan has been written for this chapter or topic.'} /></Card> : (
          <>
            <div className="grid items-start gap-4 md:grid-cols-2 xl:grid-cols-4">
              {SECTIONS.map((s) => (
                <Card key={s.id} className="p-4">
                  <h4 className="mb-3 border-b border-border pb-2 font-semibold text-navy">{s.title}</h4>
                  <dl className="space-y-3">
                    {s.id === 'summary' && <Value def={{ key: 'numberofperiod', label: 'Number of periods' }} row={doc} options={options} />}
                    {s.fields.map((f) => <Value key={f.key} def={f} row={doc} options={options} />)}
                  </dl>
                </Card>
              ))}
            </div>
            <Card className="p-4">
              <h4 className="font-semibold text-navy">Day planning</h4>
              {doc.days.length === 0 ? <p className="mt-2 text-sm text-text-secondary">No days are planned.</p> : (
                <ul className="mt-3 space-y-2">
                  {doc.days.map((d, i) => {
                    const shown = open.includes(i);
                    return (
                      <li key={i} className="rounded-control border border-border p-3">
                        <button type="button" aria-expanded={shown} onClick={() => setOpen((o) => (shown ? o.filter((x) => x !== i) : [...o, i]))} className="flex w-full items-center gap-2 text-left">
                          {shown ? <ChevronDown className="size-4 text-text-muted" aria-hidden /> : <ChevronRight className="size-4 text-text-muted" aria-hidden />}
                          <span className="text-sm font-semibold text-navy">Day {i + 1}: {d.topicname}</span>
                          {d.classtime && <span className="text-support text-text-secondary">{d.classtime}</span>}
                        </button>
                        {shown && <dl className="mt-3 grid gap-3 pl-6 md:grid-cols-2 xl:grid-cols-3">{DAY_FIELDS.map((f) => <Value key={f.key} def={f} row={d} options={options} />)}</dl>}
                      </li>
                    );
                  })}
                </ul>
              )}
            </Card>
          </>
        )}
      <ConfirmDelete open={removing} noun="lesson plan" onClose={() => setRemoving(false)} onConfirm={async () => { await run(() => deleteLessonDoc(Number(chapterId), Number(topic) || undefined), qc, ['lms-lesson-doc', 'lms-lesson-docs'], 'Deleted'); }} />
    </div>
  );
}
