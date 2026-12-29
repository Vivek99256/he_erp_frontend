'use client';
import * as React from 'react';
import { Select } from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { fetchCourses, lmsDelete, lmsSave, type Course, type Named, type Row } from '@/services/staff-lms';
import { RecordsCard } from '@/features/talent/records-card';
import { nice } from '@/features/talent/journey-dialog';
import { courseFields } from './course-fields';
import { Loaded, Tiles, useLmsRun } from './shared';

/** People & Competency > LMS > Learning Catalog. */
export function CatalogScreen() {
  return <Loaded name="courses" load={fetchCourses}>{(d) => <Catalog courses={d.courses} departments={d.departments} />}</Loaded>;
}

function Catalog({ courses, departments }: { courses: Course[]; departments: Named[] }) {
  const run = useLmsRun();
  const [status, setStatus] = React.useState('all');
  const rows = courses.filter((c) => status === 'all' || c.status === status);
  const enrolled = courses.filter((c) => c.learners > 0);
  const text = (v: unknown) => String(v ?? '-');
  type Column = [string, (r: Row) => React.ReactNode, (r: Row) => string];
  // Every row here is a course.
  const column = (head: string, value: (c: Course) => string): Column => [head, (r) => value(r as Course), (r) => value(r as Course)];

  return (
    <div className="space-y-4">
      <Tiles items={[['Total courses', courses.length], ['Active', courses.filter((c) => c.status === 'active').length], ['Total learners', courses.reduce((n, c) => n + c.learners, 0)],
        ['Avg completion', enrolled.length ? `${Math.round(enrolled.reduce((n, c) => n + c.completion, 0) / enrolled.length)}%` : '-']]} />
      <div className="max-w-52"><Select aria-label="Status" value={status} onValueChange={setStatus} options={[{ value: 'all', label: 'All statuses' }, { value: 'active', label: 'Active' }, { value: 'inactive', label: 'Inactive' }]} /></div>
      <RecordsCard one="course" rows={rows} fields={courseFields(departments)} run={run} initial={{ status: 'active', enrollment_rule: 'open', certificate_enabled: 1, passing_score: 80, sessions_count: 1, is_mandatory: 0 }}
        save={(id, body) => lmsSave('courses', id, body)} remove={(id) => lmsDelete(`courses/${id}`)}
        columns={[
          column('Course', (c) => c.title), column('Department', (c) => text(c.department)), column('Category', (c) => text(c.category)), column('Type', (c) => text(c.course_type)),
          column('Lessons', (c) => text(c.lessons)), column('Learners', (c) => text(c.learners)), column('Completion', (c) => `${c.completion}%`),
          ['Status', (r) => <><Badge variant={r.status === 'active' ? 'success' : 'neutral'}>{nice(r.status)}</Badge> <Badge variant={r.published_at ? 'success' : 'warning'}>{r.published_at ? 'Published' : 'Draft'}</Badge></>,
            (r) => `${r.status} ${r.published_at ? 'published' : 'draft'}`],
        ]} />
    </div>
  );
}
