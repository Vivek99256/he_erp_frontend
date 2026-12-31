'use client';
import * as React from 'react';
import { useQueries, useQuery } from '@tanstack/react-query';
import { Award, BarChart3, Brain, CheckCircle2, ChevronLeft, ChevronRight, ClipboardCheck, FileText, Flag, Globe, Info, Layers, Lightbulb, Link2, Network, Quote, Sparkles, Target, TriangleAlert, Zap } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { EmptyState, ErrorState } from '@/components/ui/states';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { intelligenceItemText } from '@/features/documents/app/documents/_components/textbook-concept-intelligence';
import { IdmsApi, type ChapterReviewSummary, type ReviewConceptDetail, type ReviewConceptRow } from '@/features/documents/app/documents/_lib/idms-api';

type Source = { documentId: number; chapterId: number; subjectId: number };

/** One saved part of the chapter's extraction, shared by the topic list and the concept page. */
const read = <T,>({ documentId, chapterId, subjectId }: Source, part: string, query?: Record<string, string>) => ({
  queryKey: ['live', 'chapter-concepts', documentId, chapterId, subjectId, part, query?.key ?? ''],
  queryFn: () => IdmsApi.getChapterReview<T>(documentId, chapterId, subjectId, part, query),
  staleTime: 60_000,
});
const kept = (concepts: ReviewConceptRow[] = []) => concepts.filter((c) => !c.excluded && !c.merge_into);

/** The topics of one chapter; opening a topic lists its concepts, each with its intelligence. */
export function ChapterTopics({ source, open, onToggle, onOpen, fallback }: { source: Source; open: number[]; onToggle: (index: number) => void; onOpen: (key: string) => void; fallback: React.ReactNode }) {
  const summary = useQuery(read<ChapterReviewSummary>(source, ''));
  if (summary.isLoading) return <Skeleton className="h-20" />;
  // Someone without the right to read the extraction still sees the plain topic names.
  if (!summary.data || summary.data.topics.length === 0) return <>{fallback}</>;

  return (
    <ul className="divide-y divide-border">
      {summary.data.topics.map((t, i) => {
        const isOpen = open.includes(t.index);
        return (
          <li key={t.index}>
            <button type="button" aria-expanded={isOpen} onClick={() => onToggle(t.index)} className="flex w-full items-center gap-3 py-3 text-left">
              <ChevronRight className={`size-4 shrink-0 text-text-secondary transition-transform ${isOpen ? 'rotate-90' : ''}`} aria-hidden />
              <span className="min-w-0 flex-1 text-sm font-semibold text-navy">{i + 1}. {t.name}</span>
              <Badge variant="neutral">{t.concepts} concept{t.concepts === 1 ? '' : 's'}</Badge>
            </button>
            {isOpen && <TopicConcepts source={source} index={t.index} onOpen={onOpen} />}
          </li>
        );
      })}
    </ul>
  );
}

function TopicConcepts({ source, index, onOpen }: { source: Source; index: number; onOpen: (key: string) => void }) {
  const q = useQuery(read<{ concepts: ReviewConceptRow[] }>(source, `topics/${index}`));
  if (q.error) return <ErrorState description={(q.error as Error).message} onRetry={() => q.refetch()} />;
  if (!q.data) return <Skeleton className="mb-3 ml-7 h-14" />;
  const concepts = kept(q.data.concepts);
  if (concepts.length === 0) return <p className="pb-3 pl-7 text-sm text-text-secondary">No concepts in this topic yet.</p>;

  return (
    <ol className="divide-y divide-border pb-2 pl-7">
      {concepts.map((c, n) => (
        <li key={c.key} className="flex flex-wrap items-center gap-3 py-2.5">
          <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-background text-support font-medium text-navy">{n + 1}</span>
          <span className="min-w-0 flex-1 break-words text-sm text-navy">{c.name}</span>
          {!c.verified && <Badge variant="neutral">Incomplete</Badge>}
          <Button size="sm" variant="outline" onClick={() => onOpen(c.key)}><Brain aria-hidden />Concept Intelligence</Button>
        </li>
      ))}
    </ol>
  );
}

/** The concepts of one syllabus chapter, one at a time. Reads saved results only: nothing here starts processing. */

const SECTIONS: Record<string, { icon: React.ElementType; about: string }> = {
  overview: { icon: Info, about: 'A short summary of this concept. Start here.' },
  knowledge: { icon: Brain, about: 'Facts a student should know.' },
  abilities: { icon: Target, about: 'What a student should be able to do.' },
  skills: { icon: Zap, about: 'Skills this concept builds.' },
  competencies: { icon: Award, about: 'Where the knowledge and skills come together.' },
  blooms: { icon: Layers, about: "The level of thinking asked for, on Bloom's taxonomy." },
  dok: { icon: BarChart3, about: 'How deep the thinking has to go (Depth of Knowledge).' },
  prerequisites: { icon: Link2, about: 'What to know before starting this.' },
  misconceptions: { icon: TriangleAlert, about: 'Mistakes students often make, and how to put them right.' },
  realworld: { icon: Globe, about: 'Where this is used outside the classroom.' },
  pedagogy: { icon: Lightbulb, about: 'Ways to teach it.' },
  objectives: { icon: Flag, about: 'What a lesson sets out to do.' },
  outcomes: { icon: CheckCircle2, about: 'What a student can show afterwards.' },
  blueprint: { icon: FileText, about: 'How to plan questions on it.' },
  rubrics: { icon: ClipboardCheck, about: 'How to mark the answers.' },
  relationships: { icon: Network, about: 'How it links to other concepts.' },
  evidence: { icon: Quote, about: 'The source passages behind this concept.' },
  reasoning: { icon: Sparkles, about: 'Why the items above were written this way.' },
};

type Item = Record<string, unknown>;
const applicable = (items: Item[]) => items.filter((i) => i.status !== 'not_applicable');
const text = (i: Item, key: string) => (typeof i[key] === 'string' ? (i[key] as string).trim() : '');

function Items({ section, concept, items }: { section: string; concept: string; items: Item[] }) {
  if (items.length === 0) return <Card><EmptyState title="Nothing here yet" description="The sources do not support anything for this section." /></Card>;
  if (section === 'overview') {
    return (
      <div className="space-y-3">
        <Card className="p-4">
          <p className="text-support font-medium uppercase text-text-muted">Concept</p>
          <p className="mt-1 font-semibold text-navy">{concept}</p>
        </Card>
        {items.map((item, n) => (
          <Card key={n} className="p-4">
            <p className="text-support font-medium uppercase text-text-muted">What it means</p>
            <p className="mt-1 whitespace-pre-wrap break-words text-sm">{text(item, 'definition') || text(item, 'summary') || intelligenceItemText(item)}</p>
          </Card>
        ))}
      </div>
    );
  }
  return (
    <ul className="grid gap-3 lg:grid-cols-2">
      {items.map((item, n) => (
        <li key={n}>
          <Card className="h-full p-4">
            <p className="whitespace-pre-wrap break-words text-sm">{item.status === 'not_applicable' ? text(item, 'basis') || 'Not applicable' : intelligenceItemText(item)}</p>
          </Card>
        </li>
      ))}
    </ul>
  );
}

export function ChapterConcepts({ source, initialKey }: { source: Source; initialKey: string }) {
  const [picked, setPicked] = React.useState(initialKey);
  const [tab, setTab] = React.useState('overview');
  const summary = useQuery(read<ChapterReviewSummary>(source, ''));
  const topics = summary.data?.topics ?? [];
  const lists = useQueries({ queries: topics.map((t) => read<{ concepts: ReviewConceptRow[] }>(source, `topics/${t.index}`)) });
  const concepts = lists.flatMap((q, i) => kept(q.data?.concepts).map((c) => ({ ...c, topic: topics[i].name })));
  const at = Math.max(0, concepts.findIndex((c) => c.key === picked));
  const current = concepts[at];
  const detail = useQuery({ ...read<ReviewConceptDetail>(source, 'concept', { key: current?.key ?? '' }), enabled: !!current });

  const failed = summary.error ?? lists.find((q) => q.error)?.error;
  if (failed) return <Card><ErrorState description={(failed as Error).message} onRetry={() => { summary.refetch(); lists.forEach((q) => q.refetch()); }} /></Card>;
  if (summary.isLoading || lists.some((q) => q.isLoading)) return <div className="space-y-3"><Skeleton className="h-20" /><Skeleton className="h-40" /></div>;
  if (!current) return <Card><EmptyState title="No concepts yet" description="This chapter has not been processed. Start processing from the Document Library." /></Card>;

  return (
    <div className="space-y-4">
      <Card className="flex flex-wrap items-center justify-between gap-3 p-4">
        <div className="min-w-0">
          <h3 className="break-words text-section text-navy">{current.name}</h3>
          <p className="text-sm text-text-secondary">{current.topic}</p>
          <div className="mt-2 flex flex-wrap gap-2">
            <Badge variant="neutral">{!current.verified ? 'Incomplete' : summary.data?.run.hidden ? 'Stored' : 'Published'}</Badge>
          </div>
        </div>
        <nav aria-label="Concepts" className="flex items-center gap-2 text-sm">
          <Button size="sm" variant="outline" disabled={at <= 0} onClick={() => setPicked(concepts[at - 1].key)}><ChevronLeft aria-hidden />Previous</Button>
          <span aria-live="polite">{at + 1} of {concepts.length}</span>
          <Button size="sm" variant="outline" disabled={at >= concepts.length - 1} onClick={() => setPicked(concepts[at + 1].key)}>Next<ChevronRight aria-hidden /></Button>
        </nav>
      </Card>

      {detail.error ? <Card><ErrorState description={(detail.error as Error).message} onRetry={() => detail.refetch()} /></Card>
        : !detail.data ? <Skeleton className="h-40" /> : (
          <Tabs value={tab} onValueChange={setTab}>
            <TabsList className="flex w-full flex-wrap justify-start">
              {detail.data.sections.map((s) => {
                const Icon = SECTIONS[s.key]?.icon ?? Info;
                return (
                  <TabsTrigger key={s.key} value={s.key} className="flex items-center gap-1.5">
                    <Icon className="size-3.5" aria-hidden />{s.label.replace(/^AI /, '')}
                    {s.key !== 'overview' && <span className="text-support text-text-muted">{applicable(s.items).length}</span>}
                  </TabsTrigger>
                );
              })}
            </TabsList>
            {detail.data.sections.map((s) => (
              <TabsContent key={s.key} value={s.key} className="space-y-3">
                <p className="text-sm text-text-secondary">{SECTIONS[s.key]?.about}</p>
                <Items section={s.key} concept={current.name} items={s.items} />
              </TabsContent>
            ))}
          </Tabs>
        )}

      <p className="text-support text-text-secondary">This comes from the syllabus and open sources.</p>
    </div>
  );
}
