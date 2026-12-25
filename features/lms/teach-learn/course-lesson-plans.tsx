'use client';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { CalendarDays, ExternalLink } from 'lucide-react';
import { StatusBadge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { TableCard, THEAD, th } from '@/features/inventory/common';
import { LessonDocument } from '@/features/lms/teach-learn/course-lesson-doc';
import { useLive } from '@/hooks/use-live';
import { fmtDate } from '@/lib/mock/gen';
import { fetchLessonPlans, type Course } from '@/services/lms';

/** Lesson planning of one course: the plan document of each chapter, and the lessons scheduled by date and division. */
function ScheduledLessons({ course, planningMenu }: { course: Course; planningMenu?: number }) {
  const { ready } = useLive();
  const params = { standard_id: course.standard_id, subject_id: course.subject_id };
  const q = useQuery({ queryKey: ['live', 'lms-lesson-plans', params], queryFn: () => fetchLessonPlans(params), enabled: ready });
  const rows = q.data ?? [];

  return (
    <div className="space-y-4">
      {planningMenu && <div className="flex justify-end"><Button asChild variant="outline"><Link href={`/m/${planningMenu}`}><ExternalLink aria-hidden />Open Lesson Planning</Link></Button></div>}

      <TableCard loading={!ready || q.isLoading} error={q.error as Error | null} onRetry={() => q.refetch()} empty={rows.length === 0}
        emptyTitle="No lesson plans" emptyText="Lessons planned for this course in this year appear here.">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm tabular" style={{ minWidth: '46rem' }}>
            <thead className={THEAD}><tr><th className={th}>Date</th><th className={th}>Lesson</th><th className={th}>Division</th><th className={th}>Teacher</th><th className={th}>Taught</th></tr></thead>
            <tbody className="divide-y divide-border">
              {rows.map((r) => (
                <tr key={r.id} className="hover:bg-background/60">
                  <td className="whitespace-nowrap px-4 py-2.5"><CalendarDays className="mr-1.5 inline size-3.5 text-text-muted" aria-hidden />{r.school_date ? fmtDate(r.school_date) : '-'}</td>
                  <td className="px-4 py-2.5"><span className="font-medium text-navy">{r.title}</span>{r.description && <div className="line-clamp-2 text-support text-text-secondary">{r.description}</div>}</td>
                  <td className="px-4 py-2.5">{r.division || '-'}</td>
                  <td className="px-4 py-2.5">{r.teacher || '-'}</td>
                  <td className="px-4 py-2.5"><StatusBadge status={r.status === 'YES' ? 'Completed' : r.status === 'NO' ? 'Cancelled' : 'Planned'} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </TableCard>
    </div>
  );
}

export function CourseLessonPlans({ course, planningMenu, canSeeScheduled }: { course: Course; planningMenu?: number; canSeeScheduled: boolean }) {
  if (!canSeeScheduled) return <LessonDocument course={course} canEdit={!!planningMenu} />;
  return (
    <Tabs defaultValue="document">
      <TabsList><TabsTrigger value="document">Lesson plan</TabsTrigger><TabsTrigger value="scheduled">Scheduled lessons</TabsTrigger></TabsList>
      <TabsContent value="document"><LessonDocument course={course} canEdit={!!planningMenu} /></TabsContent>
      <TabsContent value="scheduled"><ScheduledLessons course={course} planningMenu={planningMenu} /></TabsContent>
    </Tabs>
  );
}
