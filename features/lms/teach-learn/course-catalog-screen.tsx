'use client';
import * as React from 'react';
import { useQuery } from '@tanstack/react-query';
import { BookOpen, ListTree, Network, NotebookText, RotateCcw, type LucideIcon } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { AcademicScopeSelects, EMPTY_ACADEMIC_SCOPE } from '@/components/filters/academic-scope-selects';
import { Card } from '@/components/ui/card';
import { Field } from '@/components/ui/field';
import { SearchInput } from '@/components/ui/input';
import { CourseChapters, type CourseView } from '@/features/lms/teach-learn/course-chapters';
import { useLive } from '@/hooks/use-live';
import { fetchCourses, type Course } from '@/services/lms';

/** LMS + PAL > Teach/Learn > Course catalog. Cards and category chips match the K-12 catalogue exactly, by request. */

const PAGE_SIZE = 20;

const ACCENTS = ['#6366F1', '#10B981', '#8B5CF6', '#F59E0B', '#06B6D4', '#EC4899', '#EF4444', '#D97706', '#65C600', '#4F7DF3'];
const accentOf = (subjectId: number) => ACCENTS[Math.abs(subjectId) % ACCENTS.length];

const ACTIONS: { key: CourseView; title: string; icon: LucideIcon; tone: string }[] = [
  { key: 'plan', title: 'Lesson Plan', icon: NotebookText, tone: 'border-[#FBCFE8] bg-[#FDF2F8] text-[#DB2777] hover:bg-[#FCE7F3] dark:border-[#DB2777]/40 dark:bg-[#DB2777]/15 dark:text-[#F9A8D4] dark:hover:bg-[#DB2777]/25' },
  { key: 'curriculum', title: 'Curriculum', icon: ListTree, tone: 'border-[#BAE6FD] bg-[#ECF9FF] text-[#0284C7] hover:bg-[#DDF4FF] dark:border-[#0284C7]/40 dark:bg-[#0284C7]/15 dark:text-[#7DD3FC] dark:hover:bg-[#0284C7]/25' },
  { key: 'chapters', title: 'Chapters', icon: BookOpen, tone: 'border-[#BBF7D0] bg-[#ECFDF3] text-[#16A34A] hover:bg-[#DCFBE8] dark:border-[#16A34A]/40 dark:bg-[#16A34A]/15 dark:text-[#86EFAC] dark:hover:bg-[#16A34A]/25' },
  { key: 'coherence', title: 'Coherence map', icon: Network, tone: 'border-[#FDE68A] bg-[#FFFBEB] text-[#D97706] hover:bg-[#FEF3C7] dark:border-[#D97706]/40 dark:bg-[#D97706]/15 dark:text-[#FCD34D] dark:hover:bg-[#D97706]/25' },
];

function CourseCard({ course, onOpen }: { course: Course; onOpen: (c: Course, view?: CourseView) => void }) {
  const accent = accentOf(course.subject_id);
  const isEmpty = course.chapters === 0;
  const progress = isEmpty ? 0 : Math.round((course.covered_chapters / course.chapters) * 100);

  return (
    <div
      role="button"
      aria-disabled={isEmpty || undefined}
      tabIndex={isEmpty ? -1 : 0}
      onClick={isEmpty ? undefined : () => onOpen(course)}
      onKeyDown={isEmpty ? undefined : (e) => {
        if (e.target === e.currentTarget && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); onOpen(course); }
      }}
      className={`relative rounded-[22px] border border-[#DCE3ED] bg-white dark:border-border dark:bg-surface p-5 shadow-[0_2px_5px_rgba(15,23,42,0.12)] transition duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#5648E8] focus-visible:ring-offset-2 ${
        isEmpty ? 'cursor-not-allowed' : 'cursor-pointer hover:-translate-y-0.5 hover:shadow-[0_8px_18px_rgba(15,23,42,0.12)]'
      }`}
    >
      <div className="flex items-start justify-between">
        <div className="flex min-w-0 flex-1 flex-col items-start gap-3">
          <div className="min-w-0">
            <h3 title={`${course.subject} · ${course.standard}`} className={`mt-10 line-clamp-2 min-h-10 text-center text-[17px] font-semibold leading-5 tracking-[-0.02em] ${isEmpty ? 'text-[#94A3B8]' : 'text-[#1E293B] dark:text-foreground'}`}>
              {course.subject}
            </h3>
            <p className="mt-2 flex items-center gap-1.5 text-[13px] font-medium text-[#94A3B8]"><BookOpen className="h-3.5 w-3.5" strokeWidth={1.8} />{course.chapters} chapters</p>
          </div>
        </div>

        <div className="absolute inset-x-0 top-4 flex items-center justify-center gap-1">
          {ACTIONS.map(({ key, title, icon: Icon, tone }) => (
            <button key={key} type="button" disabled={isEmpty} title={title} aria-label={`Open ${course.subject} ${title.toLowerCase()}`}
              onClick={(e) => { e.stopPropagation(); onOpen(course, key); }}
              className={`flex h-7 w-7 items-center justify-center rounded-lg border transition ${isEmpty ? 'cursor-not-allowed border-[#E2E8F0] bg-[#F1F5F9] text-[#94A3B8] dark:border-border dark:bg-background' : tone}`}>
              <Icon className="h-3.5 w-3.5" strokeWidth={1.9} />
            </button>
          ))}
        </div>
      </div>

      {/* Progress rail: share of chapters that have content. The track is a faded wash of the card's accent. */}
      <div className="mt-1 h-[5px] overflow-hidden rounded-full" style={{ backgroundColor: `${accent}29` }}>
        <div className="h-full rounded-full" style={{ width: `${progress}%`, backgroundColor: accent }} />
      </div>
    </div>
  );
}

function CategoryChips({ values, selected, onSelect }: { values: string[]; selected: string; onSelect: (v: string) => void }) {
  return (
    <div className="flex flex-wrap gap-2" role="tablist" aria-label="Filter by category">
      {['all', ...values].map((v) => (
        <button key={v} type="button" role="tab" aria-selected={selected === v} onClick={() => onSelect(v)}
          className={`shrink-0 rounded-full border px-4 py-1.5 text-[13px] font-semibold transition ${selected === v
            ? 'border-[#172554] bg-[#172554] text-white shadow-[0_3px_8px_rgba(23,37,84,0.18)] dark:border-primary dark:bg-primary'
            : 'border-[#D8E0EB] bg-white text-[#52637A] hover:border-[#8FA1BC] hover:text-[#172554] dark:border-border dark:bg-surface dark:text-text-secondary dark:hover:text-foreground'}`}>
          {v === 'all' ? 'All categories' : v}
        </button>
      ))}
    </div>
  );
}

const Panel = ({ children }: { children: React.ReactNode }) => (
  <div className="mt-8 rounded-[18px] border border-[#D9E1EE] bg-white dark:border-border dark:bg-surface px-6 py-16 text-center text-[#64748B] shadow-[0_2px_10px_rgba(15,23,42,0.05)]">{children}</div>
);

export function CourseCatalogScreen() {
  const { ready, institute_id, syear, term_id } = useLive();
  const list = useQuery({ queryKey: ['live', 'lms-courses', institute_id, syear, term_id], queryFn: () => fetchCourses(), enabled: ready });
  // Section and semester use the shared selector, which follows the term chosen in the header.
  const [scope, setScope] = React.useState(EMPTY_ACADEMIC_SCOPE);
  const { gradeId, standardId } = scope;
  const [search, setSearch] = React.useState('');
  const [category, setCategory] = React.useState('all');
  const [visible, setVisible] = React.useState(PAGE_SIZE);
  const [open, setOpen] = React.useState<{ course: Course; view: CourseView } | null>(null);
  const sentinel = React.useRef<HTMLDivElement>(null);
  const reset = React.useCallback(() => { setScope(EMPTY_ACADEMIC_SCOPE); setCategory('all'); setSearch(''); setVisible(PAGE_SIZE); }, []);
  React.useEffect(() => { reset(); setOpen(null); }, [institute_id, syear, term_id, reset]);

  const rows = React.useMemo(() => list.data ?? [], [list.data]);
  const standards = React.useMemo(() => Array.from(new Set(rows.map((r) => r.standard))), [rows]);
  const categories = React.useMemo(() => {
    const isMine = (n: string) => n.trim().toLowerCase() === 'my course';
    const all = Array.from(new Set(rows.map((r) => r.category)));
    return [...all.filter(isMine), ...all.filter((n) => !isMine(n))];
  }, [rows]);
  const filtering = gradeId !== '' || standardId !== '' || category !== 'all' || search !== '';

  // Grouped by semester, then category; the list grows as the reader scrolls.
  const filtered = React.useMemo(() => {
    const text = search.trim().toLowerCase();
    const matching = rows.filter((r) => (!gradeId || String(r.grade_id) === gradeId) && (!standardId || String(r.standard_id) === standardId) && (!text || r.subject.toLowerCase().includes(text)));
    return standards
      .flatMap((s) => categories
        .filter((c) => category === 'all' || c === category)
        .flatMap((c) => matching.filter((r) => r.standard === s && r.category === c)));
  }, [rows, standards, categories, gradeId, standardId, category, search]);
  const groups = React.useMemo(() => {
    const out: { key: string; category: string; courses: Course[] }[] = [];
    for (const r of filtered.slice(0, visible)) {
      const key = `${r.standard}|${r.category}`;
      if (out[out.length - 1]?.key !== key) out.push({ key, category: r.category, courses: [] });
      out[out.length - 1].courses.push(r);
    }
    return out;
  }, [filtered, visible]);
  const hasMore = visible < filtered.length;

  React.useEffect(() => {
    const el = sentinel.current;
    if (!el || !hasMore) return;
    const observer = new IntersectionObserver((e) => { if (e[0].isIntersecting) setVisible((n) => n + PAGE_SIZE); }, { rootMargin: '200px' });
    observer.observe(el);
    return () => observer.disconnect();
  }, [hasMore, visible, open]);

  if (open) return <CourseChapters course={open.course} initialView={open.view} onBack={() => setOpen(null)} />;

  return (
    <div>
      <h1 className="text-[28px] font-semibold tracking-[-0.03em] text-[#172554] dark:text-foreground sm:text-[34px]">Learning management</h1>

      <Card className="mt-4 space-y-3 p-4">
        <div className="grid items-end gap-3 sm:grid-cols-2 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)_minmax(0,1fr)_auto]">
          <Field label="Search">{(a) => <SearchInput {...a} placeholder="Search subject..." value={search} onChange={(e) => { setSearch(e.target.value); setVisible(PAGE_SIZE); }} onClear={() => setSearch('')} />}</Field>
          <AcademicScopeSelects value={scope} onChange={(next) => { setScope(next); setVisible(PAGE_SIZE); }} showDivision={false} allLabels={{ grade: 'All sections', standard: 'All semesters' }} />
          <Button variant="outline" onClick={reset} disabled={!filtering}><RotateCcw aria-hidden />Reset</Button>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <CategoryChips values={categories} selected={category} onSelect={(v) => { setCategory(v); setVisible(PAGE_SIZE); }} />
          <p className="text-support text-text-secondary" aria-live="polite">{list.data ? `${filtered.length} course${filtered.length === 1 ? '' : 's'}` : ''}</p>
        </div>
      </Card>

      {!ready || list.isLoading ? <Panel>Loading courses...</Panel>
        : list.error ? <Panel>{(list.error as Error).message} <button type="button" className="font-semibold underline" onClick={() => list.refetch()}>Try again</button></Panel>
          : filtered.length === 0 ? <Panel>No subjects found for the selected filters.</Panel>
            : (
              <div className="mt-5 flex flex-col gap-6">
                {groups.map((g) => (
                  <section key={g.key}>
                    <div className="mb-4 flex items-center gap-3">
                      <span className="h-px flex-1 bg-[#D9E2EE] dark:bg-border" aria-hidden="true" />
                      <h3 className="shrink-0 text-[14px] font-semibold text-[#334155] dark:text-text-secondary">{g.category}</h3>
                      <span className="h-px flex-1 bg-[#D9E2EE] dark:bg-border" aria-hidden="true" />
                    </div>
                    <div className="grid grid-cols-[repeat(auto-fill,154px)] justify-start gap-4">
                      {g.courses.map((c) => <CourseCard key={`${c.standard_id}-${c.subject_id}`} course={c} onOpen={(course, view = 'chapters') => setOpen({ course, view })} />)}
                    </div>
                  </section>
                ))}
              </div>
            )}

      {hasMore && (
        <div ref={sentinel} className="mt-10 flex items-center justify-center">
          <div className="h-8 w-8 animate-spin rounded-full border-4 border-[#C8D3E3] border-t-[#5648E8] dark:border-border dark:border-t-primary" />
        </div>
      )}
    </div>
  );
}
