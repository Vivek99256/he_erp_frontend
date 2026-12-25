'use client';
import * as React from 'react';
import { useQuery } from '@tanstack/react-query';
import { ExternalLink } from 'lucide-react';
import { Badge, StatusBadge } from '@/components/ui/badge';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { MasterCrud, today, type FieldDef } from '@/features/inventory/common';
import { useLive } from '@/hooks/use-live';
import { fmtDate, fmtInt } from '@/lib/mock/gen';
import {
  deleteBook, deleteChapter, deleteContent, deleteSyllabus, deleteTopic, fetchBooks, fetchChapters, fetchContents, fetchSyllabus, fetchTopics, saveBook, saveChapter,
  saveContent, saveSyllabus, saveTopic, type BookRow, type ChapterRow, type ContentRow, type SyllabusRow, type TopicRow,
} from '@/services/lms';
import { NONE, useLmsLookups, useScope, YES_NO } from './common';

const dash = (v: unknown) => (v === null || v === undefined || v === '' ? '-' : String(v));
const str = (v: unknown) => (v === null || v === undefined ? '' : String(v));
const flag = (b: boolean) => (b ? '1' : '0');

/* ───────────── Chapters ───────────── */
export function ChaptersScreen() {
  const sc = useScope('subject');
  const q = useQuery({ queryKey: ['live', 'lms-chapters', sc.standard, sc.subject], queryFn: () => fetchChapters({ standard_id: sc.standard, subject_id: sc.subject }), enabled: sc.ready && sc.have });
  const nextOrder = String((q.data ?? []).reduce((m, r) => Math.max(m, r.sort_order), 0) + 1);
  return (
    <MasterCrud<ChapterRow>
      noun="chapter" note="The chapters of a subject, in the order students study them." addLabel="Add chapter"
      toolbar={sc.picker} addDisabled={!sc.have}
      rows={sc.have ? q.data ?? [] : []} loading={!sc.ready || (sc.have && q.isLoading)} error={q.error as Error | null} onRetry={() => q.refetch()} keys={['lms-chapters', 'lms-courses']}
      emptyTitle={sc.have ? 'No chapters' : 'Choose a semester and subject'} emptyText={sc.have ? 'Add the first chapter of this subject.' : 'The chapters of the subject you pick appear here.'}
      blank={{ name: '', description: '', sort_order: nextOrder, show_hide: '1', availability: '1' }}
      toForm={(r) => ({ name: r.name, description: str(r.description), sort_order: String(r.sort_order), show_hide: flag(r.show_hide), availability: flag(r.availability) })}
      transform={(b) => ({ ...b, standard_id: sc.standard, subject_id: sc.subject })}
      fields={[
        { key: 'name', label: 'Chapter', required: true, maxLength: 250, wide: true }, { key: 'sort_order', label: 'Order', kind: 'number', min: 0 },
        { key: 'show_hide', label: 'Visible to students', kind: 'select', options: YES_NO }, { key: 'availability', label: 'Available', kind: 'select', options: YES_NO },
        { key: 'description', label: 'Description', kind: 'textarea', maxLength: 5000 },
      ]}
      columns={[
        { label: 'Order', right: true, render: (r) => r.sort_order }, { label: 'Chapter', render: (r) => <span className="font-medium text-navy">{r.name}</span> },
        { label: 'Topics', right: true, render: (r) => fmtInt(r.topics) }, { label: 'Content', right: true, render: (r) => fmtInt(r.contents) },
        { label: 'Visible', render: (r) => <StatusBadge status={r.show_hide ? 'Active' : 'Draft'} /> },
      ]}
      save={saveChapter} remove={deleteChapter}
    />
  );
}

/* ───────────── Topics and sub-topics ───────────── */
function TopicsBase({ sub }: { sub: boolean }) {
  const sc = useScope(sub ? 'topic' : 'chapter', 'chapter');
  const params = sub ? (sc.topic ? { chapter_id: sc.chapter, parent_id: sc.topic } : { chapter_id: sc.chapter, sub: 1 }) : { chapter_id: sc.chapter };
  const q = useQuery({ queryKey: ['live', 'lms-topics', 'list', sub, params], queryFn: () => fetchTopics(params), enabled: sc.ready && sc.have });
  const noun = sub ? 'sub-topic' : 'topic';
  const fields: FieldDef[] = [
    ...(sub ? [{ key: 'main_topic_id', label: 'Under topic', kind: 'select' as const, required: true, wide: true, options: sc.topicOptions }] : []),
    { key: 'name', label: sub ? 'Sub-topic' : 'Topic', required: true, maxLength: 250, wide: true }, { key: 'sort_order', label: 'Order', kind: 'number', min: 0 },
    { key: 'show_hide', label: 'Visible to students', kind: 'select', options: YES_NO }, { key: 'description', label: 'Description', kind: 'textarea', maxLength: 5000 },
  ];
  return (
    <MasterCrud<TopicRow>
      noun={noun} note={sub ? 'Sub-topics break a topic into smaller parts.' : 'The topics taught in a chapter.'} addLabel={`Add ${noun}`}
      toolbar={sc.picker} addDisabled={!sc.have}
      rows={sc.have ? q.data ?? [] : []} loading={!sc.ready || (sc.have && q.isLoading)} error={q.error as Error | null} onRetry={() => q.refetch()} keys={['lms-topics', 'lms-chapters', 'lms-courses']}
      emptyTitle={sc.have ? `No ${noun}s` : 'Choose a semester, subject and chapter'} emptyText={sc.have ? `Add the first ${noun}.` : `The ${noun}s of the chapter you pick appear here.`}
      blank={{ main_topic_id: sc.topic ? String(sc.topic) : '', name: '', description: '', sort_order: String((q.data ?? []).reduce((m, r) => Math.max(m, r.sort_order), 0) + 1), show_hide: '1' }}
      toForm={(r) => ({ main_topic_id: String(r.main_topic_id), name: r.name, description: str(r.description), sort_order: String(r.sort_order), show_hide: flag(r.show_hide) })}
      transform={(b) => ({ ...b, chapter_id: sc.chapter, main_topic_id: sub ? Number(b.main_topic_id) : 0 })}
      fields={fields}
      columns={[
        { label: 'Order', right: true, render: (r) => r.sort_order },
        ...(sub ? [{ label: 'Topic', render: (r: TopicRow) => sc.topicOptions.find((o) => o.value === String(r.main_topic_id))?.label ?? '-' }] : []),
        { label: sub ? 'Sub-topic' : 'Topic', render: (r) => <span className="font-medium text-navy">{r.name}</span> },
        ...(sub ? [] : [{ label: 'Sub-topics', right: true, render: (r: TopicRow) => fmtInt(r.sub_topics) }]),
        { label: 'Content', right: true, render: (r) => fmtInt(r.contents) }, { label: 'Visible', render: (r) => <StatusBadge status={r.show_hide ? 'Active' : 'Draft'} /> },
      ]}
      save={saveTopic} remove={deleteTopic}
    />
  );
}
export const TopicsScreen = () => <TopicsBase sub={false} />;
export const SubTopicsScreen = () => <TopicsBase sub />;

/* ───────────── Content ───────────── */
export function ContentScreen() {
  const sc = useScope('chapter', 'subject');
  const [text, setText] = React.useState('');
  const params = { standard_id: sc.standard, subject_id: sc.subject, chapter_id: sc.chapter, q: text.trim() || undefined };
  const q = useQuery({ queryKey: ['live', 'lms-contents', params], queryFn: () => fetchContents(params), enabled: sc.ready && sc.have });
  const topics = useQuery({ queryKey: ['live', 'lms-topics', 'subject', sc.standard, sc.subject, 0], queryFn: () => fetchTopics({ standard_id: sc.standard, subject_id: sc.subject }), enabled: sc.ready && sc.have });
  const subs = useQuery({ queryKey: ['live', 'lms-topics', 'subject', sc.standard, sc.subject, 1], queryFn: () => fetchTopics({ standard_id: sc.standard, subject_id: sc.subject, sub: 1 }), enabled: sc.ready && sc.have });
  const total = q.data?.meta.total ?? 0;
  return (
    <MasterCrud<ContentRow>
      noun="content" note="Links to videos, notes and other learning material, placed at chapter, topic or sub-topic level." addLabel="Add content" size="lg"
      toolbar={(
        <>
          {sc.picker}
          <div className="max-w-sm"><Field label="Search" helper={q.data?.meta.truncated ? `Showing 1,000 of ${fmtInt(total)} items. Narrow the filters.` : undefined}>{(a) => <Input {...a} value={text} onChange={(e) => setText(e.target.value)} placeholder="Title" />}</Field></div>
        </>
      )}
      addDisabled={!sc.have}
      rows={sc.have ? q.data?.data ?? [] : []} loading={!sc.ready || (sc.have && q.isLoading)} error={q.error as Error | null} onRetry={() => q.refetch()} keys={['lms-contents', 'lms-chapters', 'lms-topics', 'lms-courses']}
      emptyTitle={sc.have ? 'No content' : 'Choose a semester and subject'} emptyText={sc.have ? 'Add the first learning item.' : 'The content of the subject you pick appears here.'}
      blank={{ chapter_id: sc.chapter ? String(sc.chapter) : '', topic_id: '', sub_topic_id: '', title: '', link: '', category: '', description: '', sort_order: '0', show_hide: '1', restrict_date: '', meta_tags: '' }}
      toForm={(r) => ({ chapter_id: String(r.chapter_id), topic_id: r.topic_id ? String(r.topic_id) : '', sub_topic_id: r.sub_topic_id ? String(r.sub_topic_id) : '', title: r.title, link: str(r.link), category: r.category, description: r.description, sort_order: String(r.sort_order), show_hide: flag(r.show_hide), restrict_date: str(r.restrict_date), meta_tags: r.meta_tags })}
      transform={(b) => ({ ...b, topic_id: b.topic_id ?? 0, sub_topic_id: b.sub_topic_id ?? 0 })}
      fields={[
        { key: 'chapter_id', label: 'Chapter', kind: 'select', required: true, options: sc.chapterOptions, clears: ['topic_id', 'sub_topic_id'] },
        { key: 'topic_id', label: 'Topic', kind: 'select', placeholder: 'Whole chapter', clears: ['sub_topic_id'], optionsFor: (f) => (topics.data ?? []).filter((t) => String(t.chapter_id) === f.chapter_id && t.main_topic_id === 0).map((t) => ({ value: String(t.id), label: t.name })) },
        { key: 'sub_topic_id', label: 'Sub-topic', kind: 'select', placeholder: 'Whole topic', optionsFor: (f) => (subs.data ?? []).filter((t) => String(t.main_topic_id) === f.topic_id).map((t) => ({ value: String(t.id), label: t.name })) },
        { key: 'title', label: 'Title', required: true, maxLength: 250 },
        { key: 'link', label: 'Link', maxLength: 2000, wide: true, helper: 'Paste the web address of the video or document. Files uploaded in the old ERP stay as they are.', placeholder: 'https://' },
        { key: 'category', label: 'Content type', maxLength: 100, placeholder: 'Video, Notes, OER...' }, { key: 'sort_order', label: 'Order', kind: 'number', min: 0 },
        { key: 'show_hide', label: 'Visible to students', kind: 'select', options: YES_NO }, { key: 'restrict_date', label: 'Visible from', kind: 'date' },
        { key: 'meta_tags', label: 'Tags', maxLength: 250 }, { key: 'description', label: 'Description', kind: 'textarea', maxLength: 20000 },
      ]}
      columns={[
        { label: 'Title', render: (r) => <span className="font-medium text-navy">{r.title}</span> }, { label: 'Chapter', render: (r) => r.chapter },
        { label: 'Topic', render: (r) => [r.topic, r.sub_topic].filter(Boolean).join(' › ') || '-' }, { label: 'Type', render: (r) => dash(r.category) },
        { label: 'Material', render: (r) => (r.link ? <a href={r.link} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-primary hover:underline">Open<ExternalLink className="size-3" aria-hidden /></a> : r.file_name ? <Badge variant="neutral">File: {r.file_name}</Badge> : '-') },
        { label: 'Visible', render: (r) => <StatusBadge status={r.show_hide ? 'Active' : 'Draft'} /> },
      ]}
      save={saveContent} remove={deleteContent} minWidth="52rem"
    />
  );
}

/* ───────────── Syllabus ───────────── */
export function SyllabusScreen() {
  const { ready } = useLive();
  const sc = useScope('subject', 'none');
  const params = { standard_id: sc.standard, subject_id: sc.subject };
  const q = useQuery({ queryKey: ['live', 'lms-syllabus', params], queryFn: () => fetchSyllabus(params), enabled: sc.ready });
  const lk = sc.lk;
  return (
    <MasterCrud<SyllabusRow>
      noun="syllabus" note="The syllabus announced for a subject." addLabel="Add syllabus"
      toolbar={sc.picker}
      rows={q.data ?? []} loading={!ready || !sc.ready || q.isLoading} error={q.error as Error | null} onRetry={() => q.refetch()} keys={['lms-syllabus']}
      emptyTitle="No syllabus" emptyText="Add the syllabus of a subject, or change the filters."
      blank={{ standard_id: sc.standard ? String(sc.standard) : '', subject_id: sc.subject ? String(sc.subject) : '', title: '', message: '', date: today() }}
      toForm={(r) => ({ standard_id: String(r.standard_id), subject_id: String(r.subject_id), title: r.title, message: r.message, date: str(r.date) })}
      fields={[
        { key: 'standard_id', label: 'Semester', kind: 'select', required: true, options: sc.stdOptions, clears: ['subject_id'] },
        { key: 'subject_id', label: 'Subject', kind: 'select', required: true, optionsFor: (f) => (lk?.subjects ?? []).filter((s) => String(s.standard_id) === f.standard_id).map((s) => ({ value: String(s.subject_id), label: s.name })) },
        { key: 'title', label: 'Title', required: true, maxLength: 250 }, { key: 'date', label: 'Date', kind: 'date', required: true },
        { key: 'message', label: 'Details', kind: 'textarea', maxLength: 20000 },
      ]}
      columns={[
        { label: 'Date', render: (r) => (r.date ? fmtDate(r.date) : '-') }, { label: 'Semester', render: (r) => r.standard }, { label: 'Subject', render: (r) => dash(r.subject) },
        { label: 'Title', render: (r) => <span className="font-medium text-navy">{r.title}</span> }, { label: 'Details', className: 'max-w-[18rem] truncate', render: (r) => dash(r.message) },
        { label: 'Attachment', render: (r) => (r.file_name ? <Badge variant="neutral">File</Badge> : '-') },
      ]}
      save={saveSyllabus} remove={deleteSyllabus}
    />
  );
}

/* ───────────── Book list ───────────── */
export function BookListScreen() {
  const sc = useScope('chapter', 'subject');
  const params = { standard_id: sc.standard, subject_id: sc.subject };
  const q = useQuery({ queryKey: ['live', 'lms-books', params], queryFn: () => fetchBooks(params), enabled: sc.ready && sc.have });
  return (
    <MasterCrud<BookRow>
      noun="book" note="Reference books and reading material for a subject." addLabel="Add book"
      toolbar={sc.picker} addDisabled={!sc.have}
      rows={sc.have ? q.data?.data ?? [] : []} loading={!sc.ready || (sc.have && q.isLoading)} error={q.error as Error | null} onRetry={() => q.refetch()} keys={['lms-books']}
      emptyTitle={sc.have ? 'No books' : 'Choose a semester and subject'} emptyText={sc.have ? 'Add the first book of this subject.' : 'The books of the subject you pick appear here.'}
      blank={{ chapter_id: sc.chapter ? String(sc.chapter) : '', title: '', message: '', link: '', date: today(), topic_id: '' }}
      toForm={(r) => ({ chapter_id: r.chapter_id ? String(r.chapter_id) : '', title: r.title, message: r.message, link: r.link, date: str(r.date), topic_id: r.topic_id ? String(r.topic_id) : '' })}
      transform={(b, f) => ({ ...b, standard_id: sc.standard, subject_id: sc.subject, chapter_id: b.chapter_id ?? 0, topic_id: f.chapter_id && f.topic_id ? Number(f.topic_id) : 0 })}
      fields={[
        { key: 'title', label: 'Title', required: true, maxLength: 250, wide: true }, { key: 'chapter_id', label: 'Chapter', kind: 'select', placeholder: 'Whole subject', options: sc.chapterOptions },
        { key: 'date', label: 'Date', kind: 'date', required: true }, { key: 'link', label: 'Link', maxLength: 500, wide: true, placeholder: 'https://' },
        { key: 'message', label: 'Details', kind: 'textarea', maxLength: 20000 },
      ]}
      columns={[
        { label: 'Date', render: (r) => (r.date ? fmtDate(r.date) : '-') }, { label: 'Title', render: (r) => <span className="font-medium text-navy">{r.title}</span> }, { label: 'Chapter', render: (r) => dash(r.chapter) },
        { label: 'Details', className: 'max-w-[18rem] truncate', render: (r) => dash(r.message) },
        { label: 'Material', render: (r) => (r.link ? <a href={r.link} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-primary hover:underline">Open<ExternalLink className="size-3" aria-hidden /></a> : r.file_name ? <Badge variant="neutral">File</Badge> : '-') },
      ]}
      save={saveBook} remove={deleteBook}
    />
  );
}
