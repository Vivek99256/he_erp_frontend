'use client';
import * as React from 'react';
import { useInfiniteQuery, useQuery, useQueryClient } from '@tanstack/react-query';
import { Globe, Lock, MessageSquare, Paperclip, Plus, RefreshCw, RotateCcw, Send } from 'lucide-react';
import { AcademicScopeSelects, EMPTY_ACADEMIC_SCOPE } from '@/components/filters/academic-scope-selects';
import { Avatar } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Checkbox, OptionLabel, RadioGroup, RadioGroupItem } from '@/components/ui/checkbox';
import { Field } from '@/components/ui/field';
import { FileUpload } from '@/components/ui/file-upload';
import { toAttachment } from '@/features/lms/files';
import { SearchInput, Textarea } from '@/components/ui/input';
import { Select, type Option } from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { EmptyState, ErrorState } from '@/components/ui/states';
import { FormDialog, run } from '@/features/exam/common';
import { useLmsLookups } from '@/features/lms/common';
import { useAcademicLookups } from '@/hooks/use-academic-lookups';
import { useLive } from '@/hooks/use-live';
import { fmtDate } from '@/lib/mock/gen';
import { fetchChapters, fetchTopics } from '@/services/lms';
import { createDoubt, fetchDoubtFeed, fetchDoubtThread, replyToDoubt, type DoubtPost } from '@/services/lms-doubts';
import { toast } from '@/stores/toast-store';

const ALL = 'all';
const PER_PAGE = 10;

function timeAgo(value: string) {
  const date = new Date(value.replace(' ', 'T'));
  if (Number.isNaN(date.getTime())) return value;
  const minutes = Math.round((Date.now() - date.getTime()) / 60000);
  if (minutes < 1) return 'Just now';
  if (minutes < 60) return `${minutes} min ago`;
  if (minutes < 1440) return `${Math.round(minutes / 60)} h ago`;
  if (minutes < 43200) return `${Math.round(minutes / 1440)} d ago`;
  return fmtDate(value.slice(0, 10));
}

/** Subjects taught in the semesters of the header's term, optionally narrowed to one section or semester. */
function useSubjectOptions(gradeId: string, standardId: string): Option[] {
  const { lk } = useLmsLookups();
  const { data: academics } = useAcademicLookups();
  const standards = new Set((academics?.standards ?? []).filter((s) => (standardId ? String(s.id) === standardId : !gradeId || String(s.grade_id) === gradeId)).map((s) => Number(s.id)));
  const seen = new Set<number>();
  return (lk?.subjects ?? [])
    .filter((s) => standards.has(Number(s.standard_id)) && !seen.has(s.subject_id) && !!seen.add(s.subject_id))
    .map((s) => ({ value: String(s.subject_id), label: s.name }))
    .sort((a, b) => a.label.localeCompare(b.label));
}

function ComposeDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const qc = useQueryClient();
  const [scope, setScope] = React.useState(EMPTY_ACADEMIC_SCOPE);
  const [subject, setSubject] = React.useState('');
  const [chapter, setChapter] = React.useState(ALL);
  const [topic, setTopic] = React.useState(ALL);
  const [description, setDescription] = React.useState('');
  const [visibility, setVisibility] = React.useState<'public' | 'private'>('public');
  const [files, setFiles] = React.useState<File[]>([]);
  const [saving, setSaving] = React.useState(false);
  const subjects = useSubjectOptions(scope.gradeId, scope.standardId);
  const chapters = useQuery({ queryKey: ['live', 'lms-chapters', Number(scope.standardId), Number(subject)], queryFn: () => fetchChapters({ standard_id: Number(scope.standardId), subject_id: Number(subject) }), enabled: open && !!scope.standardId && !!subject });
  const topics = useQuery({ queryKey: ['live', 'lms-topics', chapter], queryFn: () => fetchTopics({ chapter_id: Number(chapter) }), enabled: open && chapter !== ALL });

  const reset = () => { setScope(EMPTY_ACADEMIC_SCOPE); setSubject(''); setChapter(ALL); setTopic(ALL); setDescription(''); setVisibility('public'); setFiles([]); };
  const close = () => { reset(); onClose(); };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!scope.standardId || !subject) return toast.error('Not posted', 'Choose a semester and a subject.');
    if (!description.trim()) return toast.error('Not posted', 'Write the question first.');
    setSaving(true);
    const ok = await run(async () => createDoubt({
      standard_id: Number(scope.standardId), subject_id: Number(subject),
      chapter_id: chapter === ALL ? undefined : Number(chapter), topic_id: topic === ALL ? undefined : Number(topic),
      description: description.trim(), visibility,
      attachment: files[0] ? await toAttachment(files[0]) : undefined,
    }), qc, ['lms-doubts'], 'Discussion posted');
    setSaving(false);
    if (ok) close();
  };

  return (
    <FormDialog open={open} title="Start a discussion" size="lg" onClose={close} onSubmit={submit} saving={saving}>
      <div className="grid gap-3 sm:grid-cols-2">
        <AcademicScopeSelects value={scope} onChange={(next) => { setScope(next); setSubject(''); setChapter(ALL); setTopic(ALL); }} showDivision={false} required={{ standard: true }} />
        <Field label="Subject" required>{(a) => <Select {...a} value={subject || undefined} disabled={!scope.standardId} onValueChange={(v) => { setSubject(v); setChapter(ALL); setTopic(ALL); }} options={subjects} placeholder="Choose a subject" />}</Field>
        <Field label="Chapter">{(a) => <Select {...a} value={chapter} disabled={!subject} onValueChange={(v) => { setChapter(v); setTopic(ALL); }} options={[{ value: ALL, label: 'Whole subject' }, ...(chapters.data ?? []).map((c) => ({ value: String(c.id), label: c.name }))]} />}</Field>
        <Field label="Topic">{(a) => <Select {...a} value={topic} disabled={chapter === ALL} onValueChange={setTopic} options={[{ value: ALL, label: 'Whole chapter' }, ...(topics.data ?? []).map((t) => ({ value: String(t.id), label: t.name }))]} />}</Field>
      </div>
      <Field label="Question" required>{(a) => <Textarea {...a} rows={5} maxLength={5000} value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Describe what you would like help with" />}</Field>
      <RadioGroup value={visibility} onValueChange={(v) => setVisibility(v as 'public' | 'private')} className="flex flex-wrap gap-5" aria-label="Who can see this">
        {([['public', 'Everyone'], ['private', 'Class only']] as const).map(([value, label]) => (
          <span key={value} className="flex items-center gap-2"><RadioGroupItem id={`doubt-${value}`} value={value} /><OptionLabel id={`doubt-${value}`}>{label}</OptionLabel></span>
        ))}
      </RadioGroup>
      <Field label="Attachment" helper="Image, PDF, Office or text file">{(a) => <FileUpload {...a} files={files} onFilesChange={setFiles} maxSizeMB={5} onError={(m) => toast.error('File not added', m)} />}</Field>
    </FormDialog>
  );
}

function Thread({ id }: { id: number }) {
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ['live', 'lms-doubt', id], queryFn: () => fetchDoubtThread(id) });
  const [message, setMessage] = React.useState('');
  const [sending, setSending] = React.useState(false);

  const send = async (e: React.FormEvent) => {
    e.preventDefault();
    setSending(true);
    const ok = await run(() => replyToDoubt(id, message.trim()), qc, ['lms-doubt', 'lms-doubts'], 'Reply posted');
    setSending(false);
    if (ok) setMessage('');
  };

  return (
    <div className="space-y-3 border-t border-border px-5 py-4">
      {q.isLoading ? <div className="space-y-2"><Skeleton className="h-10" /><Skeleton className="h-10" /></div>
        : q.error ? <ErrorState description={(q.error as Error).message} onRetry={() => q.refetch()} />
          : !q.data?.conversation.length ? <p className="text-center text-support text-text-secondary">No replies yet. Start the conversation.</p>
            : (
              <ul className="space-y-3">
                {q.data.conversation.map((r) => (
                  <li key={r.id} className="flex gap-3">
                    <Avatar name={r.author.name} size="sm" />
                    <div className="min-w-0 flex-1 rounded-card bg-background px-3 py-2">
                      <p className="flex flex-wrap items-center gap-x-2 text-support text-text-secondary">
                        <span className="font-semibold text-navy">{r.author.name}</span>{r.author.class && <span>{r.author.class}</span>}<span>{timeAgo(r.created_at)}</span>
                      </p>
                      <p className="mt-0.5 whitespace-pre-line text-sm">{r.message}</p>
                    </div>
                  </li>
                ))}
              </ul>
            )}
      <form className="flex items-end gap-2" onSubmit={send}>
        <Textarea aria-label="Write a reply" rows={2} maxLength={5000} className="flex-1" value={message} onChange={(e) => setMessage(e.target.value)} placeholder="Write a reply" />
        <Button type="submit" loading={sending} disabled={!message.trim()}><Send aria-hidden />Reply</Button>
      </form>
    </div>
  );
}

function PostCard({ post }: { post: DoubtPost }) {
  const [open, setOpen] = React.useState(false);
  return (
    <Card className="overflow-hidden">
      <article>
        <div className="p-5">
          <header className="flex items-start gap-3">
            <Avatar name={post.author.name} />
            <div className="min-w-0 flex-1">
              <p className="flex flex-wrap items-center gap-2 text-sm">
                <span className="font-semibold text-navy">{post.author.name}</span>
                {post.author.class && <Badge variant={post.author.staff ? 'default' : 'neutral'}>{post.author.class}</Badge>}
                <span className="text-support text-text-secondary">{timeAgo(post.created_at)}</span>
              </p>
              <p className="mt-0.5 text-support text-text-secondary">{post.title}</p>
            </div>
            <Badge variant={post.public ? 'success' : 'neutral'}>{post.public ? <Globe className="size-3" aria-hidden /> : <Lock className="size-3" aria-hidden />}{post.public ? 'Everyone' : 'Class only'}</Badge>
          </header>
          <p className="mt-3 whitespace-pre-line text-sm">{post.description || 'No details added.'}</p>
          {post.file_url && (
            <a href={post.file_url} target="_blank" rel="noreferrer" className="mt-3 inline-flex items-center gap-1.5 text-sm font-semibold text-primary hover:underline">
              <Paperclip className="size-3.5" aria-hidden />View attachment
            </a>
          )}
        </div>
        <div className="border-t border-border bg-background/60 px-3 py-1.5">
          <Button variant="ghost" size="sm" aria-expanded={open} onClick={() => setOpen((v) => !v)}>
            <MessageSquare aria-hidden />{post.replies === 0 ? 'Be the first to reply' : `${post.replies} ${post.replies === 1 ? 'reply' : 'replies'}`}
          </Button>
        </div>
        {open && <Thread id={post.id} />}
      </article>
    </Card>
  );
}

export function SocialScreen() {
  const { ready, institute_id, syear, term_id } = useLive();
  const [search, setSearch] = React.useState('');
  const [q, setQ] = React.useState('');
  const [scope, setScope] = React.useState(EMPTY_ACADEMIC_SCOPE);
  const [subject, setSubject] = React.useState(ALL);
  const [visibility, setVisibility] = React.useState(ALL);
  const [mine, setMine] = React.useState(false);
  const [composing, setComposing] = React.useState(false);
  const subjects = useSubjectOptions(scope.gradeId, scope.standardId);

  React.useEffect(() => { const t = setTimeout(() => setQ(search.trim()), 350); return () => clearTimeout(t); }, [search]);
  React.useEffect(() => { setScope(EMPTY_ACADEMIC_SCOPE); setSubject(ALL); }, [institute_id, syear, term_id]);

  const filters = {
    q: q || undefined, visibility: visibility === ALL ? undefined : visibility, mine: mine ? 1 : undefined,
    grade_id: scope.gradeId || undefined, standard_id: scope.standardId || undefined, subject_id: subject === ALL ? undefined : subject,
  };
  const feed = useInfiniteQuery({
    queryKey: ['live', 'lms-doubts', institute_id, syear, term_id, filters],
    queryFn: ({ pageParam }) => fetchDoubtFeed({ ...filters, page: pageParam, per_page: PER_PAGE }),
    initialPageParam: 1,
    getNextPageParam: (last) => (last.meta.page < last.meta.last_page ? last.meta.page + 1 : undefined),
    enabled: ready,
  });
  const posts = feed.data?.pages.flatMap((p) => p.data) ?? [];
  const total = feed.data?.pages[0]?.meta.total ?? 0;
  const filtering = !!(search || scope.gradeId || scope.standardId || mine || subject !== ALL || visibility !== ALL);
  const reset = () => { setSearch(''); setScope(EMPTY_ACADEMIC_SCOPE); setSubject(ALL); setVisibility(ALL); setMine(false); };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-text-secondary">Ask about any chapter and get answers from classmates and teachers.</p>
        <div className="flex gap-2">
          <Button variant="outline" onClick={() => feed.refetch()} loading={feed.isRefetching}><RefreshCw aria-hidden />Refresh</Button>
          <Button onClick={() => setComposing(true)}><Plus aria-hidden />Start a discussion</Button>
        </div>
      </div>

      <Card className="space-y-3 p-4">
        <div className="grid items-end gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
          <Field label="Search">{(a) => <SearchInput {...a} placeholder="Search discussions" value={search} onChange={(e) => setSearch(e.target.value)} onClear={() => setSearch('')} />}</Field>
          <AcademicScopeSelects value={scope} onChange={(next) => { setScope(next); setSubject(ALL); }} showDivision={false} allLabels={{ grade: 'All sections', standard: 'All semesters' }} />
          <Field label="Subject">{(a) => <Select {...a} value={subject} onValueChange={setSubject} options={[{ value: ALL, label: 'All subjects' }, ...subjects]} />}</Field>
          <Field label="Visibility">{(a) => <Select {...a} value={visibility} onValueChange={setVisibility} options={[{ value: ALL, label: 'All discussions' }, { value: 'public', label: 'Everyone' }, { value: 'private', label: 'Class only' }]} />}</Field>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <span className="flex items-center gap-2"><Checkbox id="doubt-mine" checked={mine} onCheckedChange={(v) => setMine(v === true)} /><OptionLabel id="doubt-mine">Only mine</OptionLabel></span>
          <div className="flex items-center gap-3">
            <p className="text-support text-text-secondary" aria-live="polite">{feed.data ? `${total} discussion${total === 1 ? '' : 's'}` : ''}</p>
            <Button variant="outline" size="sm" onClick={reset} disabled={!filtering}><RotateCcw aria-hidden />Reset</Button>
          </div>
        </div>
      </Card>

      {!ready || feed.isLoading ? <div className="space-y-4">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-36" />)}</div>
        : feed.error ? <Card><ErrorState description={(feed.error as Error).message} onRetry={() => feed.refetch()} /></Card>
          : posts.length === 0 ? (
            <Card><EmptyState title="No discussions" description={filtering ? 'No discussion matches these filters.' : 'No one has asked a question for this term of the academic year yet.'} /></Card>
          ) : (
            <div className="space-y-4">
              {posts.map((post) => <PostCard key={post.id} post={post} />)}
              {feed.hasNextPage && <div className="flex justify-center"><Button variant="outline" loading={feed.isFetchingNextPage} onClick={() => feed.fetchNextPage()}>Load more discussions</Button></div>}
            </div>
          )}

      <ComposeDialog open={composing} onClose={() => setComposing(false)} />
    </div>
  );
}
