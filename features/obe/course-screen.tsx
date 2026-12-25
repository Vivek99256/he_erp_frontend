'use client';
import * as React from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Alert } from '@/components/ui/alert';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { FormDialog, Header, RowActions, run } from '@/features/exam/common';
import { THEAD, th, TableCard } from '@/features/hrms/shared';
import { ConfirmDelete } from '@/features/transport/master-screen';
import { deleteCourseDetail, fetchCourseDetails, saveCourseDetail, type CourseDetail } from '@/services/obe';
import { useObeLookups, useTermStandards } from './common';

const blank = { year: '', programme: '', section: '', std: '', sub: '', code: '', nba: '', coordinator: '', teachers: '', types: '', students: '' };

export function CourseDetailsScreen() {
  const qc = useQueryClient();
  const lk = useObeLookups();
  const list = useQuery({ queryKey: ['live', 'obe-course-details'], queryFn: fetchCourseDetails, enabled: lk.ready });
  const [editing, setEditing] = React.useState<CourseDetail | 'new' | null>(null);
  const [form, setForm] = React.useState(blank);
  const [saving, setSaving] = React.useState(false);
  const [removing, setRemoving] = React.useState<CourseDetail | null>(null);
  const rows = list.data ?? [];
  const unlinked = rows.filter((r) => !r.linked).length;
  const subs = lk.subjects.filter((s) => String(s.standard_id) === form.std);
  const inTerm = useTermStandards();
  // the header term's semesters, plus the one an edited entry already has
  const stds = lk.standards.filter((s) => (!form.section || String(s.grade_id) === form.section) && (inTerm.has(s.id) || String(s.id) === form.std));
  const set = (p: Partial<typeof blank>) => setForm((s) => ({ ...s, ...p }));
  const open = (r: CourseDetail | 'new') => {
    setEditing(r);
    setForm(r === 'new' ? blank : { year: r.academic_year ?? '', programme: r.programme ?? '', section: String(lk.standards.find((s) => s.id === r.standard_id)?.grade_id ?? ''), std: r.standard_id ? String(r.standard_id) : '', sub: r.subject_id ? String(r.subject_id) : '', code: r.course_code ?? '', nba: r.course_code_nba ?? '', coordinator: r.course_coordinator ?? '', teachers: r.subject_teachers ?? '', types: r.subject_types ?? '', students: r.no_student == null ? '' : String(r.no_student) });
  };

  return (
    <div className="space-y-4">
      <Header note="Course details printed on the outcome attainment report: code, coordinator, teachers and student count for each semester and subject." label="Add course details" onAdd={() => open('new')} />
      {unlinked > 0 && <Alert variant="warning" title={`${unlinked} ${unlinked === 1 ? 'entry is' : 'entries are'} not linked to a semester and subject`}>Edit them and choose the semester and subject, otherwise the attainment report cannot find them.</Alert>}
      <TableCard loading={!lk.ready || list.isLoading} error={list.error as Error | null} onRetry={() => list.refetch()} empty={rows.length === 0} emptyTitle="No course details" emptyText="Add the details of a course, then use it in the attainment report.">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[60rem] text-left text-sm tabular">
            <thead className={THEAD}><tr><th className={th}>Academic year</th><th className={th}>Programme</th><th className={th}>Semester</th><th className={th}>Subject</th><th className={th}>Course code</th><th className={th}>NBA code</th><th className={th}>Coordinator</th><th className={th}>Teachers</th><th className={th}>L-T-L</th><th className={`${th} text-right`}>Students</th><th className={`${th} text-right`}>Actions</th></tr></thead>
            <tbody className="divide-y divide-border">
              {rows.map((r) => (
                <tr key={r.id} className="hover:bg-background/60">
                  <td className="px-4 py-2.5">{r.academic_year}</td><td className="px-4 py-2.5">{r.programme}</td>
                  <td className="px-4 py-2.5">{r.standard ?? '-'}</td><td className="px-4 py-2.5 font-medium text-navy">{r.subject ?? '-'}</td>
                  <td className="px-4 py-2.5">{r.course_code ?? '-'}</td><td className="px-4 py-2.5">{r.course_code_nba ?? '-'}</td>
                  <td className="px-4 py-2.5">{r.course_coordinator ?? '-'}</td><td className="px-4 py-2.5">{r.subject_teachers ?? '-'}</td>
                  <td className="px-4 py-2.5">{r.subject_types ?? '-'}</td><td className="px-4 py-2.5 text-right">{r.no_student ?? '-'}</td>
                  <td className="px-4 py-2.5 text-right"><RowActions noun="course details" onEdit={() => open(r)} onDelete={() => setRemoving(r)} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </TableCard>

      <FormDialog
        open={!!editing} size="lg" title={editing === 'new' ? 'Add course details' : 'Edit course details'} onClose={() => setEditing(null)} saving={saving}
        onSubmit={async (e) => {
          e.preventDefault(); setSaving(true);
          const id = editing && editing !== 'new' ? editing.id : null;
          const ok = await run(() => saveCourseDetail(id, {
            academic_year: form.year.trim(), programme: form.programme.trim(), standard_id: Number(form.std), subject_id: Number(form.sub), course_code: form.code.trim(), course_code_nba: form.nba.trim(),
            course_coordinator: form.coordinator.trim(), subject_teachers: form.teachers.trim(), subject_types: form.types.trim(), no_student: form.students === '' ? '' : Number(form.students),
          }), qc, ['obe-course-details'], 'Saved');
          setSaving(false); if (ok) setEditing(null);
        }}
      >
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Academic year" required>{(a) => <Input {...a} required maxLength={255} placeholder="2025-2026" value={form.year} onChange={(e) => set({ year: e.target.value })} />}</Field>
          <Field label="Programme" required>{(a) => <Input {...a} required maxLength={255} placeholder="B.Tech" value={form.programme} onChange={(e) => set({ programme: e.target.value })} />}</Field>
          <Field label="Section">{(a) => <Select {...a} value={form.section || 'all'} onValueChange={(v) => set({ section: v === 'all' ? '' : v, std: '', sub: '' })} options={[{ value: 'all', label: 'All sections' }, ...lk.grades.map((g) => ({ value: String(g.id), label: g.name }))]} />}</Field>
          <Field label="Semester" required>{(a) => <Select {...a} value={form.std || undefined} placeholder="Choose" onValueChange={(v) => set({ std: v, sub: '' })} options={stds.map((s) => ({ value: String(s.id), label: s.name }))} />}</Field>
          <Field label="Subject" required>{(a) => <Select {...a} value={form.sub || undefined} placeholder="Choose" disabled={!form.std} onValueChange={(v) => set({ sub: v })} options={subs.map((s) => ({ value: String(s.subject_id), label: s.name }))} />}</Field>
          <Field label="University course code">{(a) => <Input {...a} maxLength={150} value={form.code} onChange={(e) => set({ code: e.target.value })} />}</Field>
          <Field label="Course code as per NBA file">{(a) => <Input {...a} maxLength={150} value={form.nba} onChange={(e) => set({ nba: e.target.value })} />}</Field>
          <Field label="Course coordinator">{(a) => <Input {...a} maxLength={150} value={form.coordinator} onChange={(e) => set({ coordinator: e.target.value })} />}</Field>
          <Field label="Subject teachers" helper="Separate names with commas">{(a) => <Input {...a} maxLength={250} value={form.teachers} onChange={(e) => set({ teachers: e.target.value })} />}</Field>
          <Field label="L-T-L" helper="For example 3-1-0">{(a) => <Input {...a} maxLength={10} value={form.types} onChange={(e) => set({ types: e.target.value })} />}</Field>
          <Field label="Total students">{(a) => <Input {...a} type="number" min={0} max={100000} value={form.students} onChange={(e) => set({ students: e.target.value })} />}</Field>
        </div>
      </FormDialog>
      <ConfirmDelete open={!!removing} noun="course details" onClose={() => setRemoving(null)} onConfirm={async () => { if (removing) await run(() => deleteCourseDetail(removing.id), qc, ['obe-course-details'], 'Deleted'); }} />
    </div>
  );
}
