'use client';
import * as React from 'react';
import { useQuery } from '@tanstack/react-query';
import { AcademicScopeSelects, EMPTY_ACADEMIC_SCOPE } from '@/components/filters/academic-scope-selects';
import { Field } from '@/components/ui/field';
import { Select, type Option } from '@/components/ui/select';
import { useAcademicLookups } from '@/hooks/use-academic-lookups';
import { useLive } from '@/hooks/use-live';
import { fetchChapters, fetchLmsLookups, fetchTopics } from '@/services/lms';

export const NONE = 'none';
export const YES_NO = [{ value: '1', label: 'Yes' }, { value: '0', label: 'No' }];

export function useLmsLookups() {
  const { ready } = useLive();
  const q = useQuery({ queryKey: ['live', 'lms-lookups'], queryFn: fetchLmsLookups, enabled: ready });
  return { ready, ...q, lk: q.data };
}

/**
 * The header-driven Section > Semester > Division selection that every LMS picker starts from. It is cleared when the
 * institute, year or term in the header changes, and `standards` holds only the selected term's semesters that have subjects.
 */
export function useTermScope(lk: { standards: { id: number; name: string }[]; subjects: { standard_id: number }[] } | undefined) {
  const { institute_id, syear, term_id } = useLive();
  const academics = useAcademicLookups();
  const [scope, setScope] = React.useState(EMPTY_ACADEMIC_SCOPE);
  React.useEffect(() => { setScope(EMPTY_ACADEMIC_SCOPE); }, [institute_id, syear, term_id]);
  const inTerm = new Set((academics.data?.standards ?? []).map((s) => s.id));
  const standards: Option[] = (lk?.standards ?? []).filter((s) => inTerm.has(s.id) && lk?.subjects.some((x) => x.standard_id === s.id)).map((s) => ({ value: String(s.id), label: s.name }));
  return { scope, setScope, standards };
}

export const SCOPE_LABELS = { grade: 'All sections', standard: 'Choose a semester', division: 'All divisions' };

/**
 * Semester > subject (> chapter (> topic)) pickers that most LMS screens start from.
 * `levels` says how deep the screen needs to go; `required` is the level a screen cannot list without.
 */
export function useScope(levels: 'subject' | 'chapter' | 'topic', required: 'subject' | 'chapter' | 'topic' | 'none' = 'subject') {
  const { ready, lk } = useLmsLookups();
  const { scope, setScope, standards: stdOptions } = useTermScope(lk);
  const standard = scope.standardId;
  const [subject, setSub] = React.useState('');
  const [chapter, setChapter] = React.useState('');
  const [topic, setTopic] = React.useState('');
  React.useEffect(() => { setSub(''); setChapter(''); setTopic(''); }, [standard]);
  const std = standard ? Number(standard) : undefined;
  const sub = subject ? Number(subject) : undefined;
  const chapters = useQuery({ queryKey: ['live', 'lms-chapters', std, sub], queryFn: () => fetchChapters({ standard_id: std, subject_id: sub }), enabled: ready && !!std && !!sub && levels !== 'subject' });
  const topics = useQuery({ queryKey: ['live', 'lms-topics', chapter], queryFn: () => fetchTopics({ chapter_id: Number(chapter) }), enabled: ready && !!chapter && levels === 'topic' });
  const subOptions: Option[] = (lk?.subjects ?? []).filter((x) => String(x.standard_id) === standard).map((x) => ({ value: String(x.subject_id), label: x.name }));
  const chapterOptions: Option[] = (chapters.data ?? []).map((c) => ({ value: String(c.id), label: c.name }));
  const topicOptions: Option[] = (topics.data ?? []).map((t) => ({ value: String(t.id), label: t.name }));
  const have = { none: true, subject: !!std && !!sub, chapter: !!std && !!sub && !!chapter, topic: !!std && !!sub && !!chapter && !!topic }[required];
  const picker = (
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
      <AcademicScopeSelects value={scope} onChange={setScope} showDivision={false} allLabels={SCOPE_LABELS} />
      <Field label="Subject">{(a) => <Select {...a} value={subject || undefined} disabled={!standard} onValueChange={(v) => { setSub(v); setChapter(''); setTopic(''); }} options={subOptions} placeholder="Choose a subject" />}</Field>
      {levels !== 'subject' && <Field label="Chapter">{(a) => <Select {...a} value={chapter || undefined} disabled={!subject} onValueChange={(v) => { setChapter(v); setTopic(''); }} options={chapterOptions} placeholder="Choose a chapter" />}</Field>}
      {levels === 'topic' && <Field label="Topic">{(a) => <Select {...a} value={topic || undefined} disabled={!chapter} onValueChange={setTopic} options={[{ value: NONE, label: 'All topics' }, ...topicOptions]} placeholder="Choose a topic" />}</Field>}
    </div>
  );
  return {
    lk, ready, picker, have, standard: std, subject: sub, chapter: chapter ? Number(chapter) : undefined, topic: topic && topic !== NONE ? Number(topic) : undefined, topicChosen: !!topic,
    chapters: chapters.data ?? [], chapterOptions, topicOptions, stdOptions, subOptions,
  };
}
