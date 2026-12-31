'use client';
import * as React from 'react';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { BookOpen, ChevronDown, ChevronRight, ExternalLink, Layers, Target } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { EmptyState, ErrorState } from '@/components/ui/states';
import { CurriculumUnits } from '@/features/lms/planning/curriculum-units';
import { SyllabusDetails } from '@/features/lms/teach-learn/syllabus-details';
import { useLive } from '@/hooks/use-live';
import { fetchCourseCurriculum, type CurriculumChapter, type VerifiedConcept } from '@/services/lms-course';
import { fetchCurricula, type Course, type CurriculumRow } from '@/services/lms';

/** Curriculum of one course: units with their chapters and topics on the left, what the student should achieve on the right. */

const count = (n: number, noun: string) => `${n} ${noun}${n === 1 ? '' : 's'}`;

/** Older curriculum plans hold HTML. Shown as plain text, never rendered. */
const plain = (text: string) => !/<\/?[a-z][^>]*>/i.test(text) ? text
  : text.replace(/<li[^>]*>/gi, '• ').replace(/<\/(li|p|h\d|ul|ol)>|<br\s*\/?>/gi, '\n').replace(/<[^>]+>/g, '').replace(/[ \t]*\n\s*/g, '\n').trim();

function Toggle({ open, onClick, children }: { open: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button type="button" aria-expanded={open} onClick={onClick} className="flex w-full items-start gap-2 rounded-control text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary">
      {open ? <ChevronDown className="mt-0.5 size-4 shrink-0 text-text-muted" aria-hidden /> : <ChevronRight className="mt-0.5 size-4 shrink-0 text-text-muted" aria-hidden />}
      <span className="min-w-0 flex-1">{children}</span>
    </button>
  );
}

/** Statements students may rely on, each with the source sentence that supports it. */
function VerifiedConcepts({ concepts }: { concepts: VerifiedConcept[] }) {
  return (
    <div className="space-y-2 border-t border-border pt-3">
      <p className="text-support font-medium text-navy">Verified concepts</p>
      {concepts.map((c) => (
        <details key={c.name} className="text-sm">
          <summary className="cursor-pointer font-medium text-foreground">{c.name}</summary>
          <ul className="mt-2 space-y-2 pl-4">
            {c.statements.map((s) => (
              <li key={s.text}>
                <Badge variant="info" className="mr-2">{s.status === 'cross_verified' ? 'Cross-verified' : 'Source verified'}</Badge>
                {s.text}
                {s.sources.map((source) => (
                  <span key={source.title + source.quote} className="block text-support text-text-secondary">
                    “{source.quote}” — {source.url?.startsWith('https://')
                      ? <a href={source.url} target="_blank" rel="noopener noreferrer" className="underline">{source.title}</a>
                      : source.title}{source.page ? `, page ${source.page}` : ''}
                  </span>
                ))}
              </li>
            ))}
          </ul>
        </details>
      ))}
    </div>
  );
}

function ChapterRow({ chapter }: { chapter: CurriculumChapter }) {
  const [open, setOpen] = React.useState(false);
  return (
    <li className="rounded-control border border-border p-3">
      <Toggle open={open} onClick={() => setOpen(!open)}>
        <span className="block text-sm font-semibold text-navy">{chapter.name}</span>
        <span className="block text-support text-text-secondary">{count(chapter.topics.length, 'topic')} · {count(chapter.outcomes.length, 'learning outcome')}</span>
      </Toggle>
      {open && (
        <div className="mt-3 space-y-3 pl-6">
          {chapter.description && <p className="text-sm text-text-secondary">{chapter.description}</p>}
          {chapter.topics.length > 0 && (
            <ul className="space-y-1.5">
              {chapter.topics.map((t) => (
                <li key={t.id} className="text-sm"><span className="font-medium text-foreground">{t.name}</span>{t.description && <span className="block text-support text-text-secondary">{t.description}</span>}</li>
              ))}
            </ul>
          )}
          {chapter.outcomes.length > 0 && (
            <ul className="space-y-1.5 border-t border-border pt-3">
              {chapter.outcomes.map((o) => (
                <li key={o.id} className="flex items-start gap-2 text-sm"><Badge variant="neutral" className="mt-0.5 shrink-0 capitalize">{o.bloom_level}</Badge><span>{o.outcome}</span></li>
              ))}
            </ul>
          )}
          {!!chapter.verified_concepts?.length && <VerifiedConcepts concepts={chapter.verified_concepts} />}
        </div>
      )}
    </li>
  );
}

export function CourseCurriculum({ course, planMenu }: { course: Course; planMenu?: number }) {
  const { ready, syear } = useLive();
  const key = { standard_id: course.standard_id, subject_id: course.subject_id };
  const q = useQuery({ queryKey: ['live', 'lms-course-curriculum', syear, key], queryFn: () => fetchCourseCurriculum(key), enabled: ready });
  // writing units and outcomes needs the Curriculum Plan menu
  const plans = useQuery({ queryKey: ['live', 'lms-curricula', key], queryFn: () => fetchCurricula(key), enabled: ready && !!planMenu });
  const [manage, setManage] = React.useState<CurriculumRow | null>(null);
  const [closed, setClosed] = React.useState<number[]>([]);

  if (manage) return <CurriculumUnits plan={manage} onBack={() => { setManage(null); q.refetch(); }} />;
  if (!ready || q.isLoading) return <div className="grid gap-4 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]"><Skeleton className="h-72" /><Skeleton className="h-72" /></div>;
  if (q.error) return <Card><ErrorState description={(q.error as Error).message} onRetry={() => q.refetch()} /></Card>;
  const d = q.data!;

  const byId = new Map(d.chapters.map((c) => [c.id, c]));
  const inUnit = new Set(d.units.flatMap((u) => u.chapter_ids));
  const loose = d.chapters.filter((c) => !inUnit.has(c.id));
  const groups = [
    ...d.units.map((u) => ({ id: u.id, title: `Unit ${u.number}: ${u.name}`, meta: [count(u.chapter_ids.length, 'chapter'), u.marks != null ? `${u.marks} marks` : '', u.periods != null ? count(u.periods, 'period') : ''], chapters: u.chapter_ids.map((id) => byId.get(id)!).filter(Boolean) })),
    ...(loose.length ? [{ id: 0, title: d.units.length ? 'Chapters not in a unit' : 'Chapters', meta: [count(loose.length, 'chapter')], chapters: loose }] : []),
  ];
  const marks = d.units.reduce((n, u) => n + (u.marks ?? 0), 0);
  const periods = d.units.reduce((n, u) => n + (u.periods ?? 0), 0);
  const writeUp = d.plan ? ([['Objective', d.plan.objective], ['Alignment', d.plan.alignment], ['Approach', d.plan.approach], ['Assessment tools', d.plan.assessment], ['Expected outcome', d.plan.outcome]] as const).filter(([, v]) => v) : [];
  const row = plans.data?.find((p) => p.id === d.plan?.id);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <h3 className="text-base font-semibold text-navy">{d.plan?.name ?? 'No curriculum plan yet'}</h3>
          {marks > 0 && <Badge variant="info">{marks} marks</Badge>}
          {periods > 0 && <Badge variant="info">{count(periods, 'period')}</Badge>}
          <Badge variant="neutral">{count(d.chapters.length, 'chapter')}</Badge>
        </div>
        <div className="flex flex-wrap gap-2">
          {row && <Button size="sm" variant="outline" onClick={() => setManage(row)}><Layers className="size-3.5" />Units &amp; outcomes</Button>}
          {planMenu && <Button asChild size="sm" variant="outline"><Link href={`/m/${planMenu}`}><ExternalLink aria-hidden />Open Curriculum Plan</Link></Button>}
        </div>
      </div>

      {/* The newest stored version of the university syllabus. */}
      {!!d.syllabi?.length && (
        <Card className="space-y-3 p-4">
          <h4 className="flex items-center gap-2 font-semibold text-navy"><BookOpen className="size-4 text-primary" aria-hidden />Official syllabus details</h4>
          <SyllabusDetails syllabus={d.syllabi[0]} />
        </Card>
      )}

      {groups.length === 0 ? <Card><EmptyState title="Nothing to show" description="This course has no chapters yet." /></Card> : (
        <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
          <section className="space-y-3" aria-label="Units">
            {groups.map((g) => {
              const open = !closed.includes(g.id);
              return (
                <Card key={g.id} className="p-4">
                  <Toggle open={open} onClick={() => setClosed((c) => (open ? [...c, g.id] : c.filter((x) => x !== g.id)))}>
                    <span className="block font-semibold text-navy">{g.title}</span>
                    <span className="block text-support text-text-secondary">{g.meta.filter(Boolean).join(' · ')}</span>
                  </Toggle>
                  {open && <ul className="mt-3 space-y-2">{g.chapters.map((c) => <ChapterRow key={c.id} chapter={c} />)}</ul>}
                </Card>
              );
            })}
          </section>

          <section className="space-y-3" aria-label="Outcomes">
            <Card className="p-4">
              <h4 className="flex items-center gap-2 font-semibold text-navy"><Target className="size-4 text-primary" aria-hidden />Course outcomes</h4>
              {d.course_outcomes.length === 0 ? <p className="mt-2 text-sm text-text-secondary">No course outcomes are written for this subject.</p> : (
                <ul className="mt-3 space-y-2">
                  {d.course_outcomes.map((o) => <li key={o.id} className="flex items-start gap-2 text-sm"><Badge variant="info" className="shrink-0">{o.code || 'CO'}</Badge><span>{o.title}</span></li>)}
                </ul>
              )}
            </Card>
            {writeUp.length > 0 && (
              <Card className="space-y-3 p-4">
                <h4 className="flex items-center gap-2 font-semibold text-navy"><BookOpen className="size-4 text-primary" aria-hidden />About this curriculum</h4>
                {writeUp.map(([label, value]) => <div key={label}><p className="text-support font-semibold text-text-secondary">{label}</p><p className="whitespace-pre-line text-sm">{plain(String(value))}</p></div>)}
              </Card>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
