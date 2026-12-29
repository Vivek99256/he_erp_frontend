'use client';
import * as React from 'react';
import { useQuery } from '@tanstack/react-query';
import { ArrowLeft, Check, Download, ExternalLink, Trash2 } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { ConfirmDialog } from '@/components/ui/dialog';
import { Textarea } from '@/components/ui/input';
import { Progress } from '@/components/ui/progress';
import { EmptyState } from '@/components/ui/states';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { fetchLearning, fetchLearningCourse, lmsDelete, lmsPost, type Learning, type LearningCourse } from '@/services/staff-lms';
import { Loading } from '@/features/competency/shared';
import { nice } from '@/features/talent/journey-dialog';
import { downloadCertificate, Loaded, useLmsRun } from './shared';

const STATE: Record<string, string> = { enrolled: 'Not started', 'in-progress': 'In progress', completed: 'Completed' };

/** People & Competency > LMS > My Learning. */
export function MyLearningScreen() {
  const [open, setOpen] = React.useState<number | null>(null);
  if (open) return <CourseView id={open} onBack={() => setOpen(null)} />;
  return <Loaded name="learn" load={fetchLearning}>{(d) => <Mine data={d} onOpen={setOpen} />}</Loaded>;
}

function Mine({ data, onOpen }: { data: Learning; onOpen: (id: number) => void }) {
  const run = useLmsRun();
  const [leaving, setLeaving] = React.useState<{ id: number; title: string } | null>(null);

  return (
    <div className="space-y-4">
      {!data.courses.length && <Card><EmptyState title="No courses yet" description="Enrol in one below, or wait for one to be assigned to you." /></Card>}
      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
        {data.courses.map((c) => {
          const certificate = data.certificates.find((z) => z.course === c.course);
          return (
            <Card key={c.id} className="space-y-2 p-4">
              <h3 className="font-semibold text-navy">{c.course}</h3>
              <p className="text-support text-text-secondary">{c.approval_status === 'pending' ? 'Waiting for approval' : STATE[c.status]}{c.due_date ? ` · due ${c.due_date}` : ''} {c.overdue && <Badge variant="danger">Overdue</Badge>}</p>
              <Progress value={c.percent} aria-label={`${c.course} progress`} />
              <div className="flex flex-wrap gap-2">
                {c.approval_status === 'approved' && <Button onClick={() => onOpen(c.course_id)}>{c.status === 'completed' ? 'Review' : c.status === 'enrolled' ? 'Start' : 'Continue'}</Button>}
                {certificate && <Button variant="outline" onClick={() => downloadCertificate('learn/certificates', certificate.id)}><Download />Certificate</Button>}
                {!c.assigned_by && c.status !== 'completed' && <Button variant="ghost" onClick={() => setLeaving({ id: c.course_id, title: c.course })}>Unenroll</Button>}
              </div>
            </Card>
          );
        })}
      </div>
      {data.available.length > 0 && (
        <Card className="p-4">
          <h2 className="font-semibold text-navy">Course catalog</h2>
          {data.available.map((c) => (
            <div key={c.id} className="flex flex-wrap items-center gap-2 border-b border-border py-2 last:border-0">
              <div className="mr-auto"><p className="font-medium">{c.title}</p><p className="text-support text-text-secondary">{[c.category, c.short_description].filter(Boolean).join(' · ')}</p></div>
              <Button variant="outline" onClick={() => run(() => lmsPost(`learn/${c.id}/enrol`))}>{c.enrollment_rule === 'approval' ? 'Request' : 'Enroll'}</Button>
            </div>
          ))}
        </Card>
      )}
      <ConfirmDialog open={!!leaving} onOpenChange={(o) => !o && setLeaving(null)} destructive title="Leave this course?" description={`Your progress in ${leaving?.title ?? ''} is removed.`} confirmLabel="Unenroll"
        onConfirm={async () => { if (leaving && await run(() => lmsDelete(`learn/${leaving.id}/enrol`))) setLeaving(null); }} />
    </div>
  );
}

function CourseView({ id, onBack }: { id: number; onBack: () => void }) {
  const q = useQuery({ queryKey: ['live', 'staff-lms', 'learn', id], queryFn: () => fetchLearningCourse(id) });
  const run = useLmsRun();
  if (!q.data) return <Loading />;
  const d: LearningCourse = q.data;

  return (
    <div className="space-y-4">
      <Button variant="ghost" onClick={onBack}><ArrowLeft />Back to my courses</Button>
      <Card className="space-y-2 p-4">
        <h2 className="font-semibold text-navy">{d.course.title} <Badge variant={d.course.status === 'completed' ? 'success' : 'neutral'}>{STATE[d.course.status]}</Badge></h2>
        {d.course.description && <p className="whitespace-pre-wrap text-support text-text-secondary">{d.course.description}</p>}
        <Progress value={d.course.status === 'completed' ? 100 : d.course.total ? (d.course.done * 100) / d.course.total : 0} aria-label="Course progress" />
      </Card>
      <Tabs defaultValue="contents">
        <TabsList><TabsTrigger value="contents">Contents</TabsTrigger><TabsTrigger value="assessment">Assessment</TabsTrigger><TabsTrigger value="notes">Notes</TabsTrigger><TabsTrigger value="discussion">Discussions</TabsTrigger></TabsList>
        <TabsContent value="contents">
          <Card className="p-4">
            {!d.modules.length && <EmptyState title="No lessons yet" description="" />}
            {d.modules.map((m) => (
              <div key={m.id} className="pb-3">
                <h3 className="font-semibold">{m.title}</h3>
                {m.lessons.map((l) => (
                  <div key={l.id} className="flex flex-wrap items-center gap-2 border-b border-border py-2 last:border-0">
                    <Badge variant="neutral">{nice(l.kind)}</Badge>
                    <div className="mr-auto"><p>{l.title}</p>{l.description && <p className="text-support text-text-secondary">{l.description}</p>}</div>
                    {l.url && <a className="inline-flex items-center gap-1 text-primary hover:underline" href={l.url} target="_blank" rel="noopener noreferrer" onClick={() => { if (l.state === 'not-started') run(() => lmsPost(`learn/lessons/${l.id}/progress`, { status: 'in-progress' })); }}>Open <ExternalLink className="size-4" aria-hidden /></a>}
                    {l.state === 'completed' ? <Badge variant="success">Completed</Badge> : <Button variant="outline" onClick={() => run(() => lmsPost(`learn/lessons/${l.id}/progress`, { status: 'completed' }))}><Check />Mark complete</Button>}
                  </div>
                ))}
              </div>
            ))}
          </Card>
        </TabsContent>
        <TabsContent value="assessment"><Quiz data={d} /></TabsContent>
        <TabsContent value="notes"><Writing items={d.notes.map((n) => ({ id: n.id, text: n.note, head: '', mine: true }))} label="Note" add={(text) => lmsPost(`learn/${id}/notes`, { note: text })} remove={(x) => lmsDelete(`learn/notes/${x}`)} /></TabsContent>
        <TabsContent value="discussion">
          <Writing label="Post" add={(text, parent_id) => lmsPost(`learn/${id}/posts`, { message: text, parent_id })} remove={(x) => lmsDelete(`learn/posts/${x}`)} replies
            items={d.posts.filter((p) => !p.parent_id).flatMap((p) => [p, ...d.posts.filter((r) => r.parent_id === p.id)]).map((p) => ({ id: p.id, text: p.message, head: p.author, mine: p.mine, reply: !!p.parent_id }))} />
        </TabsContent>
      </Tabs>
    </div>
  );
}

function Quiz({ data }: { data: LearningCourse }) {
  const run = useLmsRun();
  const [picked, setPicked] = React.useState<Record<number, number[]>>({});
  const passed = data.attempts.some((a) => !!Number(a.passed));
  const left = data.course.max_attempts ? data.course.max_attempts - data.attempts.length : null;
  if (!data.questions.length) return <Card><EmptyState title="No quiz" description="Finishing the lessons completes this course." /></Card>;

  return (
    <Card className="space-y-4 p-4">
      <p className="text-support text-text-secondary">Pass mark {data.course.passing_score}%{left !== null ? ` · ${Math.max(0, left)} attempt(s) left` : ''}. Finish every lesson first.</p>
      {data.attempts.map((a) => <p key={a.attempt_no} className="text-support">Attempt {a.attempt_no}: {a.percent}% {Number(a.passed) ? '· passed' : '· not passed'}</p>)}
      {!passed && left !== 0 && <>
        {data.questions.map((q, i) => (
          <fieldset key={q.id} className="space-y-1">
            <legend className="font-medium">{i + 1}. {q.title}</legend>
            {q.options.map((option, n) => (
              <label key={n} className="flex items-center gap-2">
                <input type={q.multiple ? 'checkbox' : 'radio'} name={`q${q.id}`} checked={(picked[q.id] ?? []).includes(n)}
                  onChange={(e) => setPicked((s) => ({ ...s, [q.id]: !q.multiple ? [n] : e.target.checked ? [...(s[q.id] ?? []), n] : (s[q.id] ?? []).filter((x) => x !== n) }))} />
                {option}
              </label>
            ))}
          </fieldset>
        ))}
        <Button onClick={async () => { if (await run(() => lmsPost(`learn/${data.course.id}/quiz`, { answers: picked }))) setPicked({}); }}>Submit quiz</Button>
      </>}
    </Card>
  );
}

function Writing({ items, label, add, remove, replies }: {
  items: { id: number; text: string; head: string; mine: boolean; reply?: boolean }[]; label: string; replies?: boolean;
  add: (text: string, parent: number | null) => Promise<{ message: string }>; remove: (id: number) => Promise<{ message: string }>;
}) {
  const run = useLmsRun();
  const [text, setText] = React.useState('');
  const [parent, setParent] = React.useState<number | null>(null);

  return (
    <Card className="space-y-3 p-4">
      {items.map((x) => (
        <div key={x.id} className={`flex items-start gap-2 border-b border-border pb-2 ${x.reply ? 'pl-6' : ''}`}>
          <div className="mr-auto">{x.head && <p className="text-support font-semibold">{x.head}</p>}<p className="whitespace-pre-wrap">{x.text}</p></div>
          {replies && !x.reply && <Button variant="ghost" onClick={() => setParent(x.id)}>Reply</Button>}
          {x.mine && <Button variant="ghost" size="icon-sm" aria-label={`Delete ${label.toLowerCase()}`} onClick={() => run(() => remove(x.id))}><Trash2 /></Button>}
        </div>
      ))}
      {parent && <p className="text-support text-text-secondary">Replying. <button type="button" className="text-primary hover:underline" onClick={() => setParent(null)}>Cancel reply</button></p>}
      <Textarea aria-label={label} rows={3} maxLength={5000} value={text} onChange={(e) => setText(e.target.value)} />
      <Button disabled={!text.trim()} onClick={async () => { if (await run(() => add(text.trim(), parent))) { setText(''); setParent(null); } }}>{parent ? 'Reply' : `Add ${label.toLowerCase()}`}</Button>
    </Card>
  );
}
