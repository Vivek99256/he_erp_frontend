'use client';
import * as React from 'react';
import Link from 'next/link';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, BookOpen, ChevronDown, ChevronRight, ClipboardList, ExternalLink, FolderOpen, GraduationCap, HelpCircle, Pencil, Plus } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { Field } from '@/components/ui/field';
import { Input, SearchInput, Textarea } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { EmptyState, ErrorState } from '@/components/ui/states';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { FormDialog, run } from '@/features/exam/common';
import { QuestionBank } from '@/features/lms/exam-screens';
import { ChapterConcepts, ChapterTopics } from '@/features/lms/teach-learn/chapter-concepts';
import { CourseCoherence } from '@/features/lms/teach-learn/course-coherence';
import { CourseCurriculum } from '@/features/lms/teach-learn/course-curriculum';
import { CourseLessonPlans } from '@/features/lms/teach-learn/course-lesson-plans';
import { useLive } from '@/hooks/use-live';
import { useSession } from '@/hooks/use-session';
import { IdmsApi } from '@/features/documents/app/documents/_lib/idms-api';
import { EXTRACTION_STATUS, fetchOutline, saveChapter, saveContent, type Course, type Outline, type OutlineContent } from '@/services/lms';

/** LMS + PAL > Teach/Learn > Course catalog > Chapters of one course, with their classroom and teacher material. */

type Chapter = Outline['chapters'][number];
type Lane = 'classroom' | 'teacher';

const LANES: Record<Lane, { label: string; types: string[] }> = {
  classroom: { label: 'Classroom Resource', types: ['Classroom presentation', 'Video', 'Revision notes', 'Classroom activity', 'Remedial class', 'Worksheet', 'Lesson plan'] },
  teacher: { label: 'Teacher Workspace', types: ['Teacher training presentation', 'Teacher training', 'Interactive'] },
};
// Material meant for teachers says so in its content type; everything else belongs to the classroom.
const inLane = (c: OutlineContent, lane: Lane) => (c.category ?? '').toLowerCase().includes('teacher') === (lane === 'teacher');
const contentsOf = (c: Chapter) => [...c.contents, ...c.topics.flatMap((t) => [...t.contents, ...t.sub_topics.flatMap((s) => s.contents)])];
const count = (n: number, noun: string) => `${n} ${noun}${n === 1 ? '' : 's'}`;
const KEYS = ['lms-outline', 'lms-courses', 'lms-chapters', 'lms-contents'];

function Crumbs({ items }: { items: { label: string; onClick?: () => void }[] }) {
  return (
    <nav aria-label="Course" className="flex flex-wrap items-center gap-2 text-sm">
      {items.map((x, i) => (
        <React.Fragment key={`${x.label}-${i}`}>
          {i > 0 && <ChevronRight className="size-3.5 text-text-muted" aria-hidden />}
          {x.onClick ? <button type="button" onClick={x.onClick} className="font-medium text-text-secondary hover:text-navy">{x.label}</button> : <span className="font-semibold text-navy" aria-current="page">{x.label}</span>}
        </React.Fragment>
      ))}
    </nav>
  );
}

function ResourceView({ course, chapter, number, lane, onBack, onSubjects }: { course: Course; chapter: Chapter; number: number; lane: Lane; onBack: () => void; onSubjects: () => void }) {
  const qc = useQueryClient();
  const [type, setType] = React.useState('all');
  const [form, setForm] = React.useState<{ title: string; category: string; link: string; description: string } | null>(null);
  const [saving, setSaving] = React.useState(false);
  const items = contentsOf(chapter).filter((c) => inLane(c, lane));
  const used = Array.from(new Set(items.map((c) => c.category || 'Other')));
  const tabs = [...LANES[lane].types, ...used.filter((u) => !LANES[lane].types.includes(u))];
  const shown = type === 'all' ? items : items.filter((c) => (c.category || 'Other') === type);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form) return;
    setSaving(true);
    const ok = await run(() => saveContent(null, { chapter_id: chapter.id, topic_id: 0, sub_topic_id: 0, show_hide: '1', sort_order: 0, ...form }), qc, KEYS, 'Content added');
    setSaving(false);
    if (ok) setForm(null);
  };

  return (
    <div className="space-y-4">
      <Crumbs items={[{ label: 'Teach / learn', onClick: onSubjects }, { label: `${course.subject} - ${course.standard}`, onClick: onBack }, { label: LANES[lane].label }]} />
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <Button variant="outline" size="sm" onClick={onBack} aria-label="Back to chapters"><ArrowLeft aria-hidden /></Button>
          <div className="min-w-0">
            <h2 className="text-section text-navy">{LANES[lane].label}</h2>
            <p className="text-sm text-text-secondary">Chapter {number} · {chapter.name}</p>
          </div>
        </div>
        <Button onClick={() => setForm({ title: '', category: LANES[lane].types[0], link: '', description: '' })}><Plus aria-hidden />Add content</Button>
      </div>

      <Tabs value={type} onValueChange={setType}>
        <TabsList className="flex-wrap">
          <TabsTrigger value="all">All content ({items.length})</TabsTrigger>
          {tabs.map((t) => <TabsTrigger key={t} value={t}>{t} ({items.filter((c) => (c.category || 'Other') === t).length})</TabsTrigger>)}
        </TabsList>
      </Tabs>

      {shown.length === 0 ? <Card><EmptyState title="No content yet" description={`Nothing has been added to ${LANES[lane].label.toLowerCase()} for this ${type === 'all' ? 'chapter' : 'type'}.`} /></Card> : (
        <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {shown.map((c) => (
            <li key={c.id}>
              <Card className="flex h-full flex-col items-start gap-2 p-4">
                <p className="font-medium text-navy">{c.title}</p>
                <Badge variant="neutral">{c.category || 'Other'}</Badge>
                {c.link
                  ? <Button asChild size="sm" variant="outline" className="mt-auto"><a href={c.link} target="_blank" rel="noopener noreferrer"><ExternalLink aria-hidden />Open</a></Button>
                  : <p className="mt-auto text-support text-text-secondary">File uploaded in the old ERP</p>}
              </Card>
            </li>
          ))}
        </ul>
      )}

      <FormDialog open={!!form} title={`Add to ${LANES[lane].label}`} onClose={() => setForm(null)} onSubmit={submit} saving={saving} size="md">
        {form && (
          <>
            <Field label="Title" required>{(a) => <Input {...a} required maxLength={250} value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />}</Field>
            <Field label="Content type">{(a) => <Select {...a} value={form.category} onValueChange={(v) => setForm({ ...form, category: v })} options={LANES[lane].types.map((t) => ({ value: t, label: t }))} />}</Field>
            <Field label="Link" required helper="Web address of the video or document.">{(a) => <Input {...a} required type="url" maxLength={2000} placeholder="https://" value={form.link} onChange={(e) => setForm({ ...form, link: e.target.value })} />}</Field>
            <Field label="Description">{(a) => <Textarea {...a} maxLength={20000} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />}</Field>
          </>
        )}
      </FormDialog>
    </div>
  );
}

export type CourseView = 'chapters' | 'curriculum' | 'plan' | 'coherence';
const VIEWS: { value: CourseView; label: string }[] = [{ value: 'chapters', label: 'Chapters' }, { value: 'curriculum', label: 'Curriculum' }, { value: 'plan', label: 'Lesson plan' }, { value: 'coherence', label: 'Coherence map' }];

export function CourseChapters({ course, initialView = 'chapters', onBack }: { course: Course; initialView?: CourseView; onBack: () => void }) {
  const { ready } = useLive();
  const qc = useQueryClient();
  const { data: session } = useSession();
  const top = React.useRef<HTMLDivElement>(null);
  const [search, setSearch] = React.useState('');
  const [expanded, setExpanded] = React.useState<number | null>(null);
  const [resource, setResource] = React.useState<{ chapterId: number; lane: Lane | 'questions' | 'concepts'; concept?: string } | null>(null);
  // Which topics are unfolded, kept here so going back from a concept finds them as they were.
  const [openTopics, setOpenTopics] = React.useState<string[]>([]);
  const [form, setForm] = React.useState<{ id: number | null; name: string; description: string; sort_order: string; show_hide: boolean; availability: boolean } | null>(null);
  const [saving, setSaving] = React.useState(false);
  const [view, setView] = React.useState<CourseView>(initialView);
  const q = useQuery({ queryKey: ['live', 'lms-outline', course.standard_id, course.subject_id], queryFn: () => fetchOutline(course.standard_id, course.subject_id), enabled: ready });
  React.useEffect(() => { top.current?.scrollIntoView({ block: 'start' }); }, [resource, view]);

  const chapters = React.useMemo(() => q.data?.chapters ?? [], [q.data]);
  const text = search.trim().toLowerCase();
  const shown = chapters.map((c, i) => ({ c, number: i + 1 })).filter(({ c }) => !text || c.name.toLowerCase().includes(text));
  const topics = chapters.reduce((n, c) => n + c.topics.length, 0);
  // Homework and assignment are their own pages; only those in the signed-in user's menu are offered.
  const work = [['student_homework.index', 'Homework'], ['lmsAssignment.index', 'Assignment']]
    .map(([link, label]) => ({ label, id: session?.menus?.find((m) => m.link === link)?.id }))
    .filter((x): x is { label: string; id: number } => !!x.id);
  // The bank is for question setters; the same menus carry the right to its API.
  const canSeeQuestions = !!session?.menus?.some((m) => m.link === 'question_paper.index' || m.link === 'question_master.index');
  // Lesson plans open for whoever may read them; adding one stays on the Lesson Planning page.
  const planningMenu = session?.menus?.find((m) => m.link === 'lessonplanning.index')?.id;
  const canSeePlans = !!planningMenu || !!session?.menus?.some((m) => m.link === 'lessonplanningReport.index');
  const curriculumMenu = session?.menus?.find((m) => m.link === 'lms_curriculum.index')?.id;
  const publish = async (documentId: number, chapterId: number) => {
    if (!window.confirm('Publish this chapter to students?')) return;
    setSaving(true);
    await run(() => IdmsApi.publishAcademicChapter(documentId, chapterId), qc, KEYS, 'Chapter published');
    setSaving(false);
  };
  const nextOrder = String(chapters.reduce((m, c) => Math.max(m, c.sort_order), 0) + 1);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form) return;
    const { id, show_hide, availability, sort_order, ...rest } = form;
    setSaving(true);
    const ok = await run(() => saveChapter(id, { ...rest, sort_order: Number(sort_order) || 0, show_hide: show_hide ? '1' : '0', availability: availability ? '1' : '0', standard_id: course.standard_id, subject_id: course.subject_id }), qc, KEYS, id ? 'Chapter saved' : 'Chapter added');
    setSaving(false);
    if (ok) setForm(null);
  };

  if (view !== 'chapters') {
    const has = (...links: string[]) => !!session?.menus?.some((m) => links.includes(m.link ?? ''));
    return (
      <div ref={top} className="space-y-4">
        <Crumbs items={[{ label: 'Teach / learn', onClick: onBack }, { label: 'Subjects', onClick: onBack }, { label: `${course.subject} - ${course.standard}` }]} />
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-section text-navy">{course.subject} - {course.standard}</h2>
          <Tabs value={view} onValueChange={(v) => setView(v as CourseView)}>
            <TabsList className="flex-wrap">{VIEWS.map((v) => <TabsTrigger key={v.value} value={v.value}>{v.label}</TabsTrigger>)}</TabsList>
          </Tabs>
        </div>
        {view === 'curriculum' && <CourseCurriculum course={course} planMenu={curriculumMenu} />}
        {view === 'plan' && <CourseLessonPlans course={course} planningMenu={planningMenu} canSeeScheduled={canSeePlans} />}
        {view === 'coherence' && <CourseCoherence course={course} canEdit={has('topic_master.index', 'lms_curriculum.index')} />}
      </div>
    );
  }

  const open = resource ? chapters.findIndex((c) => c.id === resource.chapterId) : -1;
  if (resource && open >= 0) {
    const chapter = chapters[open];
    return (
      <div ref={top}>
        {resource.lane === 'concepts' && chapter.extraction_document_id ? (
          <div className="space-y-4">
            <Crumbs items={[{ label: 'Teach / learn', onClick: onBack }, { label: `${course.subject} - ${course.standard}`, onClick: () => setResource(null) }, { label: 'Concepts' }]} />
            <div className="flex items-center gap-3">
              <Button variant="outline" size="sm" onClick={() => setResource(null)} aria-label="Back to chapters"><ArrowLeft aria-hidden /></Button>
              <div className="min-w-0">
                <h2 className="text-section text-navy">Concepts</h2>
                <p className="text-sm text-text-secondary">Chapter {open + 1} · {chapter.name}</p>
              </div>
            </div>
            <ChapterConcepts key={`${chapter.id}-${resource.concept}`} source={{ documentId: chapter.extraction_document_id, chapterId: chapter.id, subjectId: course.subject_id }} initialKey={resource.concept ?? ''} />
          </div>
        ) : resource.lane === 'concepts' ? null : resource.lane === 'questions' ? (
          <div className="space-y-4">
            <Crumbs items={[{ label: 'Teach / learn', onClick: onBack }, { label: `${course.subject} - ${course.standard}`, onClick: () => setResource(null) }, { label: 'Question Bank' }]} />
            <div className="flex items-center gap-3">
              <Button variant="outline" size="sm" onClick={() => setResource(null)} aria-label="Back to chapters"><ArrowLeft aria-hidden /></Button>
              <div className="min-w-0">
                <h2 className="text-section text-navy">Question Bank</h2>
                <p className="text-sm text-text-secondary">Chapter {open + 1} · {chapter.name}</p>
              </div>
            </div>
            <QuestionBank fixed={{ standard: course.standard_id, subject: course.subject_id, id: chapter.id, name: chapter.name }} />
          </div>
        ) : <ResourceView key={`${resource.chapterId}-${resource.lane}`} course={course} chapter={chapter} number={open + 1} lane={resource.lane} onBack={() => setResource(null)} onSubjects={onBack} />}
      </div>
    );
  }

  return (
    <div ref={top} className="space-y-4">
      <Crumbs items={[{ label: 'Teach / learn', onClick: onBack }, { label: 'Subjects', onClick: onBack }, { label: `${course.subject} - ${course.standard}` }]} />

      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <span className="flex size-12 shrink-0 items-center justify-center rounded-card bg-primary-soft text-primary"><GraduationCap aria-hidden /></span>
          <div>
            <h2 className="text-section text-navy">{course.subject} - {course.standard}</h2>
            <p className="text-sm text-text-secondary">{q.data ? `${count(chapters.length, 'chapter')} · ${count(topics, 'topic')}` : ' '}</p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <Tabs value={view} onValueChange={(v) => setView(v as CourseView)}>
            <TabsList className="flex-wrap">{VIEWS.map((v) => <TabsTrigger key={v.value} value={v.value}>{v.label}</TabsTrigger>)}</TabsList>
          </Tabs>
          <Button onClick={() => setForm({ id: null, name: '', description: '', sort_order: nextOrder, show_hide: true, availability: true })} disabled={!q.data}><Plus aria-hidden />Add chapter</Button>
        </div>
      </div>

      {chapters.length > 0 && <SearchInput aria-label="Search chapters" placeholder="Search chapters..." value={search} onChange={(e) => setSearch(e.target.value)} onClear={() => setSearch('')} className="max-w-sm" />}

      {!ready || q.isLoading ? <div className="space-y-3"><Skeleton className="h-20" /><Skeleton className="h-20" /><Skeleton className="h-20" /></div>
        : q.error ? <Card><ErrorState description={(q.error as Error).message} onRetry={() => q.refetch()} /></Card>
          : shown.length === 0 ? <Card><EmptyState icon={<BookOpen aria-hidden />} title="No chapters found" description={text ? 'Try another search.' : 'Chapters of this course have not been added.'} /></Card>
            : (
              <ul className="space-y-3">
                {shown.map(({ c, number }) => {
                  const isOpen = expanded === c.id;
                  const all = contentsOf(c);
                  return (
                    <li key={c.id}>
                      <Card>
                        <div className="flex flex-col gap-3 p-4 lg:flex-row lg:items-center">
                          <button type="button" aria-expanded={isOpen} onClick={() => setExpanded(isOpen ? null : c.id)} className="flex min-w-0 flex-1 items-center gap-3 text-left">
                            <ChevronDown className={`size-4.5 shrink-0 text-text-secondary transition-transform ${isOpen ? '' : '-rotate-90'}`} aria-hidden />
                            <span className="min-w-0">
                              <span className="block font-semibold text-navy">Chapter {number} · {c.name}</span>
                              <span className="block text-support text-text-secondary">{count(c.topics.length, 'topic')} · {count(all.length, 'content item')}{c.extraction_status ? ` · ${EXTRACTION_STATUS[c.extraction_status]}` : c.visible ? '' : ' · Hidden'}</span>
                            </span>
                          </button>
                          <div className="flex flex-wrap items-center gap-2">
                            {c.publishable && c.extraction_document_id && <Button size="sm" disabled={saving} onClick={() => publish(c.extraction_document_id!, c.id)}>Publish</Button>}
                            {(Object.keys(LANES) as Lane[]).map((lane) => (
                              <Button key={lane} size="sm" variant="outline" onClick={() => setResource({ chapterId: c.id, lane })}><FolderOpen aria-hidden />{LANES[lane].label} ({all.filter((x) => inLane(x, lane)).length})</Button>
                            ))}
                            {canSeeQuestions && <Button size="sm" variant="outline" onClick={() => setResource({ chapterId: c.id, lane: 'questions' })}><HelpCircle aria-hidden />Question Bank ({c.questions})</Button>}
                            {work.length > 0 && (
                              <DropdownMenu>
                                <DropdownMenuTrigger asChild><Button size="sm" variant="outline"><ClipboardList aria-hidden />Homework/Assignment<ChevronDown aria-hidden /></Button></DropdownMenuTrigger>
                                <DropdownMenuContent>{work.map((w) => <DropdownMenuItem key={w.id} asChild><Link href={`/m/${w.id}`}>{w.label}</Link></DropdownMenuItem>)}</DropdownMenuContent>
                              </DropdownMenu>
                            )}
                            <Button size="sm" variant="ghost" aria-label={`Edit chapter ${c.name}`} onClick={() => setForm({ id: c.id, name: c.name, description: c.description ?? '', sort_order: String(c.sort_order), show_hide: c.visible, availability: c.available })}><Pencil aria-hidden /></Button>
                          </div>
                        </div>
                        {isOpen && (
                          <div className="space-y-2 border-t border-border p-4">
                            {c.description && <p className="text-sm text-text-secondary">{c.description}</p>}
                            {(() => {
                              const plain = c.topics.length === 0 ? <p className="text-sm text-text-secondary">No topics have been added to this chapter.</p> : (
                              <ol className="space-y-2">
                                {c.topics.map((t, i) => (
                                  <li key={t.id}>
                                    <p className="text-sm font-medium text-navy">{number}.{i + 1} {t.name}</p>
                                    {t.sub_topics.length > 0 && <ul className="mt-1 space-y-0.5 border-l border-border pl-3">{t.sub_topics.map((s) => <li key={s.id} className="text-sm">{s.name}</li>)}</ul>}
                                  </li>
                                ))}
                              </ol>
                            );
                              if (!c.extraction_document_id) return plain;
                              return (
                                <ChapterTopics
                                  source={{ documentId: c.extraction_document_id, chapterId: c.id, subjectId: course.subject_id }}
                                  open={openTopics.filter((k) => k.startsWith(`${c.id}:`)).map((k) => Number(k.split(':')[1]))}
                                  onToggle={(i) => setOpenTopics((all) => all.includes(`${c.id}:${i}`) ? all.filter((k) => k !== `${c.id}:${i}`) : [...all, `${c.id}:${i}`])}
                                  onOpen={(key) => setResource({ chapterId: c.id, lane: 'concepts', concept: key })}
                                  fallback={plain}
                                />
                              );
                            })()}
                          </div>
                        )}
                      </Card>
                    </li>
                  );
                })}
              </ul>
            )}

      <FormDialog open={!!form} title={form?.id ? 'Edit chapter' : 'Add chapter'} onClose={() => setForm(null)} onSubmit={submit} saving={saving} size="md">
        {form && (
          <>
            <Field label="Chapter" required>{(a) => <Input {...a} required maxLength={250} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />}</Field>
            <Field label="Order">{(a) => <Input {...a} type="number" min={0} value={form.sort_order} onChange={(e) => setForm({ ...form, sort_order: e.target.value })} />}</Field>
            <Field label="Description">{(a) => <Textarea {...a} maxLength={5000} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />}</Field>
          </>
        )}
      </FormDialog>
    </div>
  );
}
