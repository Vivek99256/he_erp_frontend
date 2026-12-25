'use client';
import * as React from 'react';
import { ArrowLeft, ExternalLink, Eye, Pencil, Plus, Trash2, UserPlus } from 'lucide-react';
import { EnterpriseDataTable } from '@/components/tables/enterprise-data-table';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { FormDialog } from '@/features/exam/common';
import { HEAD, Loading, Pair, TABLE, TD, TH } from '@/features/finance/deposit/common';
import { ConfirmDelete } from '@/features/transport/master-screen';
import { post, put, remove, rows, view, type ProfileShow, type ReviewShow, type Row, type TrainingForm, type TrainingShow } from '@/services/placement';
import { bodyFrom, Chips, columnsFrom, day, Fields, Gate, Panel, stamp, Status, time, Toolbar, toOptions, useAct, usePlacementQuery, useValues, valuesFrom, words, type FieldDef } from './common';

const VERIFICATION = { pending: 'Pending', verified: 'Verified', rejected: 'Rejected' };

// ───────────── profile verification ─────────────
export function VerificationScreen() {
  const [status, setStatus] = React.useState('');
  const [open, setOpen] = React.useState<number | null>(null);
  const meta = usePlacementQuery(['verification'], () => view<{ counts: Record<string, number> }>('verification'));
  const list = usePlacementQuery(['verification-rows', status], () => rows('verification/data', { status }));
  return (
    <Gate q={meta}>
      {({ data, can }) => (
        <div className="space-y-4">
          <Toolbar note={can.act ? 'Check each registered student’s academic details before they can apply.' : 'Registered students and their verification state.'} />
          <Chips labels={VERIFICATION} counts={data.counts} value={status} onChange={setStatus} />
          <EnterpriseDataTable<Row>
            columns={columnsFrom<Row>({ enrollment_no: 'Enrollment', student: 'Student', course: 'Course', cgpa: 'CGPA', active_backlogs: 'Backlogs', completeness: 'Profile', verification_status: 'Verification', updated_at: 'Updated' }, {
              student: (r) => <button type="button" className="font-medium text-primary hover:underline" onClick={() => setOpen(r.id)}>{r.student}</button>,
              updated_at: (r) => stamp(r.updated_at),
            })}
            data={list.data?.data ?? []}
            getRowId={(r) => String(r.id)}
            loading={list.busy}
            error={list.error ? (list.error as Error).message : null}
            onRetry={() => list.refetch()}
            rowActions={[{ label: 'Open profile', icon: <Eye />, onClick: (r: Row) => setOpen(r.id) }]}
            exportName="Placement profiles"
            emptyTitle="No registrations"
            emptyDescription="Profiles appear here once students register for placement."
          />
          {open && <ProfileDialog id={open} canDecide={can.act} onClose={() => setOpen(null)} />}
        </div>
      )}
    </Gate>
  );
}

function ProfileDialog({ id, canDecide, onClose }: { id: number; canDecide: boolean; onClose: () => void }) {
  const q = usePlacementQuery(['profile', id], () => view<ProfileShow>(`verification/${id}`));
  const [remarks, setRemarks] = React.useState('');
  const act = useAct();
  const decide = async (status: 'verified' | 'rejected') => { if (await act.run(() => post(`verification/${id}`, { status, remarks }))) onClose(); };
  const data = q.data?.data;
  const p = data?.profile;
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent size="lg" title={data?.student?.name ?? 'Placement profile'} description={data?.student ? `${data.student.enrollment_no} · ${data.student.standard_name ?? ''}` : undefined}
        footer={<>
          <Button variant="outline" onClick={onClose}>Close</Button>
          {canDecide && p && <Button variant="destructive" loading={act.busy} onClick={() => void decide('rejected')}>Reject</Button>}
          {canDecide && p && <Button loading={act.busy} onClick={() => void decide('verified')}>Verify</Button>}
        </>}>
        {q.error ? <p role="alert" className="text-sm text-danger-fg">{(q.error as Error).message}</p> : !data || !p ? <Loading /> : (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-2"><Status value={p.verification_status} /><span className="text-sm text-text-secondary">Profile {p.completeness}% complete</span></div>
            <dl className="grid gap-4 sm:grid-cols-3">
              <Pair label="CGPA">{p.cgpa}</Pair><Pair label="10th %">{p.tenth_percent}</Pair><Pair label="12th %">{p.twelfth_percent}</Pair>
              <Pair label="Active backlogs">{p.active_backlogs}</Pair><Pair label="Passing year">{p.passing_year}</Pair><Pair label="Email">{data.student?.email}</Pair>
              <Pair label="Skills">{p.skills?.map((s) => s.name ?? s.skill_name).filter(Boolean).join(', ')}</Pair>
              <Pair label="LinkedIn">{p.linkedin_url}</Pair><Pair label="GitHub">{p.github_url}</Pair>
              <Pair label="Projects">{p.projects}</Pair><Pair label="Certifications">{p.certifications}</Pair><Pair label="Achievements">{p.achievements}</Pair>
              {p.verification_remarks && <Pair label="Last remarks">{p.verification_remarks}</Pair>}
              <Pair label="Resume">{data.resume_url && <a className="inline-flex items-center gap-1 text-primary hover:underline" href={data.resume_url} target="_blank" rel="noopener noreferrer"><ExternalLink className="size-3.5" />Open resume</a>}</Pair>
            </dl>
            {canDecide && (
              <label className="block space-y-1.5 text-sm font-medium">Remarks
                <Input value={remarks} onChange={(e) => setRemarks(e.target.value)} placeholder="Required when rejecting" aria-invalid={act.errors.remarks ? true : undefined} />
                {act.errors.remarks && <span role="alert" className="block text-support font-normal text-danger-fg">{act.errors.remarks}</span>}
              </label>
            )}
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}

// ───────────── resume reviews ─────────────
export function ResumeReviewsScreen() {
  const [status, setStatus] = React.useState('');
  const [open, setOpen] = React.useState<number | null>(null);
  const meta = usePlacementQuery(['reviews'], () => view<{ counts: Record<string, number> }>('resume-reviews'));
  const list = usePlacementQuery(['reviews-rows', status], () => rows('resume-reviews/data', { status }));
  return (
    <Gate q={meta}>
      {({ data, can }) => (
        <div className="space-y-4">
          <Toolbar note="Students who asked for feedback on their resume." />
          <Chips labels={{ requested: 'Requested', reviewed: 'Reviewed' }} counts={data.counts} value={status} onChange={setStatus} />
          <EnterpriseDataTable<Row>
            columns={columnsFrom<Row>({ enrollment_no: 'Enrollment', student: 'Student', course: 'Course', status: 'Status', requested_at: 'Requested' }, {
              student: (r) => <button type="button" className="font-medium text-primary hover:underline" onClick={() => setOpen(r.id)}>{r.student}</button>,
              requested_at: (r) => stamp(r.requested_at),
            })}
            data={list.data?.data ?? []}
            getRowId={(r) => String(r.id)}
            loading={list.busy}
            error={list.error ? (list.error as Error).message : null}
            onRetry={() => list.refetch()}
            rowActions={[{ label: 'Open', icon: <Eye />, onClick: (r: Row) => setOpen(r.id) }]}
            exportName="Resume reviews"
            emptyTitle="No requests"
            emptyDescription="No student has asked for a resume review."
          />
          {open && <ReviewDialog id={open} canReply={can.act} onClose={() => setOpen(null)} />}
        </div>
      )}
    </Gate>
  );
}

function ReviewDialog({ id, canReply, onClose }: { id: number; canReply: boolean; onClose: () => void }) {
  const q = usePlacementQuery(['review', id], () => view<ReviewShow>(`resume-reviews/${id}`));
  const data = q.data?.data;
  if (!data) return <FormDialog open title="Resume review" saving={false} onClose={onClose} onSubmit={(e) => e.preventDefault()}><Gate q={q}>{() => null}</Gate></FormDialog>;
  return <ReviewForm id={id} data={data} canReply={canReply} onClose={onClose} />;
}

function ReviewForm({ id, data, canReply, onClose }: { id: number; data: ReviewShow; canReply: boolean; onClose: () => void }) {
  const fields: FieldDef[] = [{ name: 'feedback', label: 'Feedback to the student', type: 'textarea', required: true, help: 'At least 10 characters.', disabled: !canReply }];
  const form = useValues(valuesFrom(fields, data.review));
  const act = useAct();
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canReply) return onClose();
    const body = await bodyFrom(fields, form.values);
    if (await act.run(() => post(`resume-reviews/${id}`, body), 'Sent')) onClose();
  };
  return (
    <FormDialog open title={`Resume · ${data.student?.name ?? ''}`} size="lg" saving={act.busy} onClose={onClose} onSubmit={submit}>
      <dl className="grid gap-4 sm:grid-cols-3">
        <Pair label="Enrollment">{data.student?.enrollment_no}</Pair>
        <Pair label="CGPA">{data.profile?.cgpa}</Pair>
        <Pair label="Resume">{data.resume_url && <a className="inline-flex items-center gap-1 text-primary hover:underline" href={data.resume_url} target="_blank" rel="noopener noreferrer"><ExternalLink className="size-3.5" />Open resume</a>}</Pair>
        {data.review.request_note && <div className="sm:col-span-3"><Pair label="Student's note">{data.review.request_note}</Pair></div>}
      </dl>
      <Fields fields={fields} values={form.values} onChange={form.set} errors={act.errors} />
    </FormDialog>
  );
}

// ───────────── training and mock tests ─────────────
export function TrainingScreen() {
  const [type, setType] = React.useState('all');
  const [open, setOpen] = React.useState<number | null>(null);
  const meta = usePlacementQuery(['training'], () => view<{ types: Record<string, string> }>('training'));
  const list = usePlacementQuery(['training-rows', type], () => rows('training/data', { training_type: type === 'all' ? '' : type }));
  const [editing, setEditing] = React.useState<{ id: number | null } | null>(null);
  const [deleting, setDeleting] = React.useState<Row | null>(null);
  const act = useAct();

  if (open) return <TrainingDetail id={open} onBack={() => setOpen(null)} />;
  return (
    <Gate q={meta}>
      {({ data, can }) => (
        <div className="space-y-4">
          <Toolbar note="Aptitude, soft-skill and mock-interview sessions with attendance and scores.">
            {can.write && <Button onClick={() => setEditing({ id: null })}><Plus />New session</Button>}
          </Toolbar>
          <EnterpriseDataTable<Row>
            columns={columnsFrom<Row>({ title: 'Session', training_type: 'Type', trainer: 'Trainer', session_date: 'Date', status: 'Status', participants: 'Participants', present: 'Present' }, {
              title: (r) => <button type="button" className="text-left font-medium text-primary hover:underline" onClick={() => setOpen(r.id)}>{r.title}</button>,
              session_date: (r) => day(r.session_date),
            })}
            data={list.data?.data ?? []}
            getRowId={(r) => String(r.id)}
            loading={list.busy}
            error={list.error ? (list.error as Error).message : null}
            onRetry={() => list.refetch()}
            rowActions={[
              { label: 'Open', icon: <Eye />, onClick: (r: Row) => setOpen(r.id) },
              ...(can.write ? [
                { label: 'Edit', icon: <Pencil />, onClick: (r: Row) => setEditing({ id: r.id }) },
                { label: 'Delete', icon: <Trash2 />, destructive: true, onClick: (r: Row) => setDeleting(r) },
              ] : []),
            ]}
            toolbarExtra={<div className="w-48"><Select aria-label="Training type" value={type} onValueChange={setType} options={[{ value: 'all', label: 'All types' }, ...toOptions(data.types)]} /></div>}
            exportName="Training sessions"
            emptyTitle="No sessions"
            emptyDescription={can.write ? 'Plan the first training session.' : 'No session has been planned.'}
          />
          {editing && <TrainingDialog id={editing.id} onClose={() => setEditing(null)} />}
          <ConfirmDelete open={!!deleting} noun="session" onClose={() => setDeleting(null)} onConfirm={async () => { if (deleting) await act.run(() => remove(`training/${deleting.id}`), 'Deleted'); }} />
        </div>
      )}
    </Gate>
  );
}

function TrainingDialog({ id, onClose }: { id: number | null; onClose: () => void }) {
  const q = usePlacementQuery(['training-form', id], () => view<TrainingForm>(id ? `training/${id}/edit` : 'training/create'));
  if (!q.data) return <FormDialog open title={id ? 'Edit session' : 'New session'} saving={false} size="lg" onClose={onClose} onSubmit={(e) => e.preventDefault()}><Gate q={q}>{() => null}</Gate></FormDialog>;
  return <TrainingFormDialog id={id} data={q.data.data} onClose={onClose} />;
}

function TrainingFormDialog({ id, data, onClose }: { id: number | null; data: TrainingForm; onClose: () => void }) {
  const fields: FieldDef[] = [
    { name: 'title', label: 'Title', type: 'text', required: true, span: true },
    { name: 'training_type', label: 'Type', type: 'select', required: true, options: toOptions(data.types) },
    { name: 'trainer', label: 'Trainer', type: 'text' },
    { name: 'session_date', label: 'Date', type: 'date', required: true },
    { name: 'start_time', label: 'Starts', type: 'time' },
    { name: 'end_time', label: 'Ends', type: 'time' },
    { name: 'venue', label: 'Venue', type: 'text' },
    { name: 'max_score', label: 'Maximum score', type: 'number' },
    { name: 'status', label: 'Status', type: 'select', required: true, options: ['scheduled', 'completed', 'cancelled'].map((v) => ({ value: v, label: words(v) })) },
    { name: 'standard_ids', label: 'Courses', type: 'multiselect', options: data.standards, help: 'None ticked means all courses.' },
    { name: 'description', label: 'Description', type: 'textarea' },
  ];
  const form = useValues(valuesFrom(fields, data.training));
  const act = useAct();
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const body = await bodyFrom(fields, form.values);
    if (await act.run(() => (id ? put(`training/${id}`, body) : post('training', body)))) onClose();
  };
  return (
    <FormDialog open title={id ? 'Edit session' : 'New session'} size="lg" saving={act.busy} onClose={onClose} onSubmit={submit}>
      <Fields fields={fields} values={form.values} onChange={form.set} errors={act.errors} />
    </FormDialog>
  );
}

type Marks = Record<number, { attendance: string; score: string; rating: string; feedback: string }>;

function TrainingDetail({ id, onBack }: { id: number; onBack: () => void }) {
  const q = usePlacementQuery(['training-show', id], () => view<TrainingShow>(`training/${id}`));
  return (
    <div className="space-y-4">
      <Button variant="ghost" size="sm" onClick={onBack}><ArrowLeft />All sessions</Button>
      <Gate q={q}>{({ data, can }) => <TrainingBody key={JSON.stringify(data.rows)} id={id} data={data} canWrite={can.write} canMark={can.act} />}</Gate>
    </div>
  );
}

function TrainingBody({ id, data, canWrite, canMark }: { id: number; data: TrainingShow; canWrite: boolean; canMark: boolean }) {
  const [marks, setMarks] = React.useState<Marks>(() => Object.fromEntries(data.rows.map((r) => [r.student_id, { attendance: r.attendance, score: r.score ?? '', rating: r.rating ? String(r.rating) : '', feedback: r.feedback ?? '' }])));
  const [dirty, setDirty] = React.useState(false);
  const act = useAct();
  const t = data.training;
  const set = (s: number, k: keyof Marks[number], v: string) => { setMarks((m) => ({ ...m, [s]: { ...m[s], [k]: v } })); setDirty(true); };
  return (
    <>
      <div className="flex flex-wrap items-center gap-3"><h2 className="text-section text-navy">{t.title}</h2><Status value={t.status} /></div>
      <Panel title="Session">
        <dl className="grid gap-4 sm:grid-cols-4">
          <Pair label="Type">{data.types[t.training_type]}</Pair>
          <Pair label="When">{`${day(t.session_date)} ${time(t.start_time)}`}</Pair>
          <Pair label="Trainer">{t.trainer}</Pair>
          <Pair label="Venue">{t.venue}</Pair>
          <Pair label="Courses">{data.standards || 'All courses'}</Pair>
          <Pair label="Maximum score">{t.max_score ? Number(t.max_score) : ''}</Pair>
        </dl>
      </Panel>
      <Panel title={`Participants (${data.rows.length})`} action={(
        <div className="flex gap-2">
          {canWrite && <Button size="sm" variant="outline" loading={act.busy} onClick={() => void act.run(() => post(`training/${id}/assign`), 'Participants added')}><UserPlus />Add students of these courses</Button>}
          {canMark && data.rows.length > 0 && <Button size="sm" loading={act.busy} disabled={!dirty} onClick={async () => { if (await act.run(() => post(`training/${id}/save`, { rows: marks }))) setDirty(false); }}>Save marks</Button>}
        </div>
      )}>
        {data.rows.length === 0 ? <p className="text-sm text-text-secondary">Nobody is assigned yet.</p> : (
          <div className="overflow-x-auto">
            <table className={`${TABLE} min-w-[56rem]`}>
              <thead className={HEAD}><tr><th className={TH}>Student</th><th className={TH}>Attendance</th><th className={TH}>Score</th><th className={TH}>Rating (1-5)</th><th className={TH}>Feedback</th></tr></thead>
              <tbody className="divide-y divide-border">
                {data.rows.map((r) => {
                  const m = marks[r.student_id];
                  return (
                    <tr key={r.student_id}>
                      <td className={TD}><p className="font-medium">{r.student}</p><p className="text-support text-text-secondary">{r.enrollment_no} · {r.course}</p></td>
                      <td className={`${TD} w-40`}><Select aria-label={`Attendance of ${r.student}`} disabled={!canMark} value={m.attendance} onValueChange={(v) => set(r.student_id, 'attendance', v)} options={[{ value: 'pending', label: 'Pending' }, { value: 'present', label: 'Present' }, { value: 'absent', label: 'Absent' }]} /></td>
                      <td className={`${TD} w-28`}><Input aria-label={`Score of ${r.student}`} type="number" disabled={!canMark} value={m.score} onChange={(e) => set(r.student_id, 'score', e.target.value)} /></td>
                      <td className={`${TD} w-24`}><Input aria-label={`Rating of ${r.student}`} type="number" min={1} max={5} disabled={!canMark} value={m.rating} onChange={(e) => set(r.student_id, 'rating', e.target.value)} /></td>
                      <td className={TD}><Input aria-label={`Feedback for ${r.student}`} disabled={!canMark} value={m.feedback} onChange={(e) => set(r.student_id, 'feedback', e.target.value)} /></td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Panel>
    </>
  );
}
