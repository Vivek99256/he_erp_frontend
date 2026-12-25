'use client';
import * as React from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Eye, Trash2 } from 'lucide-react';
import { Badge, StatusBadge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { Field } from '@/components/ui/field';
import { FileUpload } from '@/components/ui/file-upload';
import { Input, Textarea } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { CheckList } from '@/features/exam/common';
import { Loading } from '@/features/hrms/shared';
import { FormDialog, Header, run, TableCard, THEAD, th, today } from '@/features/inventory/common';
import { fmtDate, fmtInt } from '@/lib/mock/gen';
import {
  createAssignment, createHomework, deleteAssignments, deleteHomework, fetchAssignmentFile, fetchAssignments, fetchClassStudents, fetchHomework, fetchHomeworkFile, fetchPapers, reviewAssignment, submitHomework,
  type AssignmentRow, type HomeworkRow, type WorkType,
} from '@/services/lms';
import { toast } from '@/stores/toast-store';
import { NONE, useLmsLookups } from './common';
import { QuestionPapers } from './exam-screens';
import { useClassPick } from './assess-common';
import { ATTACHMENT_ACCEPT, ATTACHMENT_MAX_MB, FileLink, RowFile, toAttachment } from './files';

const dash = (v: unknown) => (v === null || v === undefined || v === '' ? '-' : String(v));
const cls = (r: { standard: string; division: string | null }) => `${r.standard}${r.division ? ` · ${r.division}` : ''}`;

function ConfirmGroup({ open, what, count, onClose, onConfirm }: { open: boolean; what: string; count: number; onClose: () => void; onConfirm: () => Promise<void> }) {
  const [busy, setBusy] = React.useState(false);
  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent title={`Delete ${what}?`} size="sm">
        <p className="text-sm text-text-secondary">This removes it for {fmtInt(count)} student{count === 1 ? '' : 's'}, including any submission already marked. It cannot be undone.</p>
        <div className="mt-4 flex justify-end gap-2 border-t border-border pt-3">
          <Button type="button" variant="outline" onClick={onClose}>Cancel</Button>
          <Button type="button" variant="destructive" loading={busy} onClick={async () => { setBusy(true); try { await onConfirm(); } finally { setBusy(false); onClose(); } }}>Delete</Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

/** Rows given to many students at once are shown as one line with a student count. */
function groupRows<T extends { id: number }>(rows: T[], key: (r: T) => string) {
  const map = new Map<string, T[]>();
  rows.forEach((r) => { const k = key(r); map.set(k, [...(map.get(k) ?? []), r]); });
  return [...map.values()];
}

/* ───────────── Set homework / assignment ───────────── */
type Kind = 'homework' | 'assignment' | WorkType;
const workType = (kind: Kind) => (kind === 'worksheet' || kind === 'project' ? kind : undefined);

function SetWork({ kind, open, onClose }: { kind: Kind; open: boolean; onClose: () => void }) {
  const type = workType(kind);
  const isHw = kind === 'homework';
  const qc = useQueryClient();
  const { ready } = useLmsLookups();
  const pick = useClassPick({ allSubjects: false });
  const [title, setTitle] = React.useState('');
  const [desc, setDesc] = React.useState('');
  const [due, setDue] = React.useState('');
  const [paper, setPaper] = React.useState(NONE);
  const [chosen, setChosen] = React.useState<number[]>([]);
  const [files, setFiles] = React.useState<File[]>([]);
  const [saving, setSaving] = React.useState(false);
  const students = useQuery({ queryKey: ['live', 'lms-class-students', pick.standard, pick.division], queryFn: () => fetchClassStudents(pick.standard!, pick.division), enabled: ready && open && !!pick.standard });
  const papers = useQuery({ queryKey: ['live', 'lms-papers', 'for-assignment', type ?? 'online', pick.standard, pick.subject], queryFn: () => fetchPapers({ standard_id: pick.standard, subject_id: pick.subject }, type), enabled: ready && open && !isHw && !!pick.standard && !!pick.subject });
  React.useEffect(() => { setChosen((students.data ?? []).map((s) => s.id)); }, [students.data]);
  React.useEffect(() => { setPaper(NONE); }, [pick.standard, pick.subject]);
  const list = (students.data ?? []).map((s) => ({ id: s.id, name: `${s.roll_no ? `${s.roll_no}. ` : ''}${s.name}` }));
  return (
    <FormDialog
      open={open} title={type ? `Send ${type}` : `Set ${kind}`} size="lg" onClose={onClose} saving={saving}
      onSubmit={async (e) => {
        e.preventDefault();
        if (!pick.standard || !pick.subject) { toast.error('Not saved', 'Choose a semester and subject.'); return; }
        if (chosen.length === 0) { toast.error('Not saved', 'Choose at least one student.'); return; }
        if (type && paper === NONE) { toast.error('Not saved', `Choose a ${type} paper.`); return; }
        setSaving(true);
        const body = { standard_id: pick.standard, division_id: pick.division ?? null, subject_id: pick.subject, title, description: desc || null, submission_date: due, student_ids: chosen.length === list.length ? undefined : chosen, ...(!isHw && paper !== NONE ? { paper_id: Number(paper) } : {}) };
        const ok = await run(async () => (isHw ? createHomework({ ...body, attachment: files[0] ? await toAttachment(files[0]) : undefined }) : createAssignment({ ...body, attachment: files[0] ? await toAttachment(files[0]) : undefined }, type)), qc, ['lms-homework', 'lms-assignments'], 'Saved');
        setSaving(false);
        if (ok) { setTitle(''); setDesc(''); setDue(''); setFiles([]); onClose(); }
      }}
    >
      {pick.picker}
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Title" required>{(a) => <Input {...a} required maxLength={50} value={title} onChange={(e) => setTitle(e.target.value)} />}</Field>
        <Field label="Due date" required>{(a) => <Input {...a} type="date" required min={today()} value={due} onChange={(e) => setDue(e.target.value)} />}</Field>
        {!isHw && (
          <Field label={type ? `${type === 'worksheet' ? 'Worksheet' : 'Project'} paper` : 'Question paper'} required={!!type} helper={type ? `The ${type} students answer.` : 'Optional. The questions students answer.'}>{(a) => <Select {...a} value={paper} disabled={!pick.subject} onValueChange={setPaper} options={[{ value: NONE, label: type ? `Choose a ${type} paper` : 'No question paper' }, ...(papers.data ?? []).map((p) => ({ value: String(p.id), label: p.paper_name }))]} />}</Field>
        )}
        <Field label="Details" className="sm:col-span-2" helper={isHw ? undefined : 'Up to 50 characters.'}>{(a) => (isHw ? <Textarea {...a} rows={3} maxLength={5000} value={desc} onChange={(e) => setDesc(e.target.value)} /> : <Input {...a} maxLength={50} value={desc} onChange={(e) => setDesc(e.target.value)} />)}</Field>
        <Field label="Attachment" className="sm:col-span-2" helper={`Optional. PDF, image, Office or text file, up to ${ATTACHMENT_MAX_MB} MB.`}>{(a) => <FileUpload {...a} files={files} onFilesChange={setFiles} accept={ATTACHMENT_ACCEPT} maxSizeMB={ATTACHMENT_MAX_MB} onError={(m) => toast.error('File not added', m)} />}</Field>
      </div>
      {!pick.standard ? <p className="text-support text-text-secondary">Choose a semester to see its students.</p> : students.isLoading ? <Loading /> : <CheckList label={`Students (${chosen.length} of ${list.length} chosen)`} items={list} selected={chosen} onChange={setChosen} />}
      <p className="text-support text-text-secondary">Students get this {kind} in their list. App notifications are not sent from here.</p>
    </FormDialog>
  );
}

/* ───────────── Homework ───────────── */
function StudentsDialog({ title, rows, onClose, kind }: { title: string; rows: (HomeworkRow | AssignmentRow)[] | null; onClose: () => void; kind: Kind }) {
  const files = (rows ?? []).some((r) => r.submission_file);
  return (
    <Dialog open={!!rows} onOpenChange={(o) => !o && onClose()}>
      <DialogContent title={title} size="lg">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm tabular" style={{ minWidth: '30rem' }}>
            <thead className={THEAD}><tr><th className={th}>Student</th><th className={th}>Enrolment</th><th className={th}>Status</th><th className={th}>Remarks</th>{files && <th className={th}>Submitted file</th>}</tr></thead>
            <tbody className="divide-y divide-border">
              {(rows ?? []).map((r) => {
                const done = kind === 'homework' ? (r as HomeworkRow).done : (r as AssignmentRow).submitted;
                const remark = kind === 'homework' ? (r as HomeworkRow).submission_remarks : (r as AssignmentRow).teacher_remarks;
                return <tr key={r.id}><td className="px-4 py-2.5 font-medium text-navy">{r.student}</td><td className="px-4 py-2.5">{dash(r.enrollment_no)}</td><td className="px-4 py-2.5"><StatusBadge status={done ? 'Completed' : 'Pending'} /></td><td className="px-4 py-2.5">{dash(remark)}</td>{files && <td className="px-4 py-2.5">{r.submission_file ? <FileLink label="Download" load={() => (kind === 'homework' ? fetchHomeworkFile(r.id, 'submission') : fetchAssignmentFile(r.id))} /> : '-'}</td>}</tr>;
              })}
            </tbody>
          </table>
        </div>
      </DialogContent>
    </Dialog>
  );
}

function WorkList({ kind }: { kind: Kind }) {
  const type = workType(kind);
  const qc = useQueryClient();
  const { ready } = useLmsLookups();
  const pick = useClassPick();
  const have = !!pick.standard;
  const params = { standard_id: pick.standard, division_id: pick.division, subject_id: pick.subject };
  const q = useQuery({
    queryKey: ['live', kind === 'homework' ? 'lms-homework' : 'lms-assignments', kind, params],
    queryFn: () => (kind === 'homework' ? fetchHomework(params) : fetchAssignments(type ? params : { ...params, work_type: 'assignment' }, type)) as Promise<(HomeworkRow | AssignmentRow)[]>, enabled: ready && have,
  });
  const [adding, setAdding] = React.useState(false);
  const [viewing, setViewing] = React.useState<{ title: string; rows: (HomeworkRow | AssignmentRow)[] } | null>(null);
  const [removing, setRemoving] = React.useState<(HomeworkRow | AssignmentRow)[] | null>(null);
  const isHw = kind === 'homework';
  const groups = groupRows(q.data ?? [], (r) => (isHw
    ? [r.title, r.standard, r.division, r.subject_id, (r as HomeworkRow).date, r.submission_date].join('|')
    : [r.title, r.standard, r.division, r.subject_id, (r as AssignmentRow).created_date, r.submission_date, (r as AssignmentRow).exam_id].join('|')));
  const noun = kind;
  const action = type ? `Send ${type}` : `Set ${kind}`;

  return (
    <div className="space-y-4">
      <Header note={isHw ? 'Homework you have set. Each line is one homework given to a class.' : type ? `${type === 'worksheet' ? 'Worksheets' : 'Projects'} you have sent. Each line is one ${type} given to a class.` : 'Assignments you have set. Each line is one assignment given to a class.'} label={action} onAdd={() => setAdding(true)} />
      {pick.picker}
      <TableCard loading={!ready || (have && q.isLoading)} error={q.error as Error | null} onRetry={() => q.refetch()} empty={!have || groups.length === 0}
        emptyTitle={have ? `No ${noun}` : 'Choose a semester'} emptyText={have ? `Nothing has been set for this semester yet.` : `The ${noun} of the semester you pick appears here.`}>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm tabular" style={{ minWidth: '50rem' }}>
            <thead className={THEAD}><tr><th className={th}>Title</th><th className={th}>Semester</th><th className={th}>Subject</th>{!isHw && <th className={th}>Question paper</th>}<th className={th}>Set on</th><th className={th}>Due</th><th className={`${th} text-right`}>Students</th><th className={`${th} text-right`}>{isHw ? 'Submitted' : 'Handed in'}</th><th className={`${th} text-right`}>Actions</th></tr></thead>
            <tbody className="divide-y divide-border">
              {groups.map((g) => {
                const r = g[0];
                const done = g.filter((x) => (isHw ? (x as HomeworkRow).done : (x as AssignmentRow).submitted)).length;
                const set = isHw ? (r as HomeworkRow).date : (r as AssignmentRow).created_date;
                return (
                  <tr key={r.id} className="hover:bg-background/60">
                    <td className="px-4 py-2.5"><span className="font-medium text-navy">{dash(r.title)}</span>{r.description && <div className="line-clamp-1 text-support text-text-secondary">{r.description}</div>}{(r as HomeworkRow | AssignmentRow).attachment && <div><FileLink label="Attachment" load={() => (isHw ? fetchHomeworkFile(r.id) : fetchAssignmentFile(r.id, 'attachment'))} /></div>}</td>
                    <td className="px-4 py-2.5">{cls(r)}</td><td className="px-4 py-2.5">{dash(r.subject)}</td>
                    {!isHw && <td className="px-4 py-2.5">{dash((r as AssignmentRow).paper_name)}</td>}
                    <td className="px-4 py-2.5">{set ? fmtDate(set) : '-'}</td><td className="px-4 py-2.5">{r.submission_date ? fmtDate(r.submission_date) : '-'}</td>
                    <td className="px-4 py-2.5 text-right">{fmtInt(g.length)}</td><td className="px-4 py-2.5 text-right">{fmtInt(done)}</td>
                    <td className="whitespace-nowrap px-4 py-2.5 text-right">
                      <Button size="sm" variant="ghost" aria-label={`View students of ${noun}`} onClick={() => setViewing({ title: dash(r.title), rows: g })}><Eye className="size-3.5" /></Button>
                      <Button size="sm" variant="ghost" aria-label={`Delete ${noun}`} onClick={() => setRemoving(g)}><Trash2 className="size-3.5 text-danger-fg" /></Button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </TableCard>
      <SetWork kind={kind} open={adding} onClose={() => setAdding(false)} />
      <StudentsDialog title={viewing?.title ?? ''} rows={viewing?.rows ?? null} kind={kind} onClose={() => setViewing(null)} />
      <ConfirmGroup open={!!removing} what={noun} count={removing?.length ?? 0} onClose={() => setRemoving(null)}
        onConfirm={async () => { if (removing) await run(() => (isHw ? deleteHomework(removing.map((x) => x.id)) : deleteAssignments(removing.map((x) => x.id), type)), qc, ['lms-homework', 'lms-assignments'], 'Deleted'); }} />
    </div>
  );
}
export const HomeworkScreen = () => <WorkList kind="homework" />;
export const AssignmentScreen = () => <WorkList kind="assignment" />;

/* ───────────── Worksheet and project: send work, and the papers it is sent from ───────────── */
function WorkWithPapers({ type }: { type: WorkType }) {
  const Noun = type === 'worksheet' ? 'Worksheet' : 'Project';
  return (
    <Tabs defaultValue="sent">
      <TabsList><TabsTrigger value="sent">Send {type}</TabsTrigger><TabsTrigger value="papers">{Noun} papers</TabsTrigger></TabsList>
      <TabsContent value="sent"><WorkList kind={type} /></TabsContent>
      <TabsContent value="papers"><QuestionPapers type={type} /></TabsContent>
    </Tabs>
  );
}
export const WorksheetScreen = () => <WorkWithPapers type="worksheet" />;
export const ProjectScreen = () => <WorkWithPapers type="project" />;

/* ───────────── Homework submission ───────────── */
export function HomeworkSubmissionScreen() {
  const qc = useQueryClient();
  const { ready } = useLmsLookups();
  const pick = useClassPick();
  const have = !!pick.standard;
  const params = { standard_id: pick.standard, division_id: pick.division, subject_id: pick.subject, status: 'N' };
  const q = useQuery({ queryKey: ['live', 'lms-homework', 'pending', params], queryFn: () => fetchHomework(params), enabled: ready && have });
  const [text, setText] = React.useState('');
  const [picked, setPicked] = React.useState<number[]>([]);
  const [remarks, setRemarks] = React.useState<Record<number, string>>({});
  const [files, setFiles] = React.useState<Record<number, File | undefined>>({});
  const [saving, setSaving] = React.useState(false);
  const rows = (q.data ?? []).filter((r) => !text.trim() || `${r.title} ${r.student} ${r.enrollment_no ?? ''}`.toLowerCase().includes(text.trim().toLowerCase()));
  React.useEffect(() => { setPicked([]); setFiles({}); }, [q.data]);
  const all = rows.length > 0 && rows.every((r) => picked.includes(r.id));

  return (
    <div className="space-y-4">
      <Header note="Homework not yet handed in. Tick the students who submitted it and mark them." label={`Mark ${picked.length || ''} as submitted`.replace('  ', ' ')} onAdd={async () => {
        if (picked.length === 0) { toast.error('Nothing chosen', 'Tick at least one student.'); return; }
        if (picked.reduce((sum, id) => sum + (files[id]?.size ?? 0), 0) > 20 * 1024 * 1024) { toast.error('Too many files at once', 'Keep the files of one save under 20 MB; mark the rest next.'); return; }
        setSaving(true);
        await run(async () => submitHomework(await Promise.all(picked.map(async (id) => ({ id, remarks: remarks[id]?.trim() || undefined, attachment: files[id] ? await toAttachment(files[id]) : undefined })))), qc, ['lms-homework'], 'Saved');
        setSaving(false);
      }} disabled={saving || picked.length === 0} />
      {pick.picker}
      <div className="max-w-sm"><Field label="Search">{(a) => <Input {...a} value={text} onChange={(e) => setText(e.target.value)} placeholder="Title or student" />}</Field></div>
      <TableCard loading={!ready || (have && q.isLoading)} error={q.error as Error | null} onRetry={() => q.refetch()} empty={!have || rows.length === 0}
        emptyTitle={have ? 'Nothing waiting' : 'Choose a semester'} emptyText={have ? 'Every homework of this semester has been handed in.' : 'The pending homework of the semester you pick appears here.'}>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm tabular" style={{ minWidth: '50rem' }}>
            <thead className={THEAD}><tr>
              <th className={th}><Checkbox aria-label="Select all" checked={all ? true : picked.length ? 'indeterminate' : false} onCheckedChange={(v) => setPicked(v === true ? rows.map((r) => r.id) : [])} /></th>
              <th className={th}>Student</th><th className={th}>Homework</th><th className={th}>Semester</th><th className={th}>Due</th><th className={th}>Remarks</th><th className={th}>Student&apos;s file</th></tr></thead>
            <tbody className="divide-y divide-border">
              {rows.map((r) => (
                <tr key={r.id} className="hover:bg-background/60">
                  <td className="px-4 py-2.5"><Checkbox aria-label={`Select ${r.student}`} checked={picked.includes(r.id)} onCheckedChange={(v) => setPicked((s) => (v === true ? [...s, r.id] : s.filter((x) => x !== r.id)))} /></td>
                  <td className="px-4 py-2.5 font-medium text-navy">{r.student}<div className="text-support font-normal text-text-secondary">{dash(r.enrollment_no)}</div></td>
                  <td className="px-4 py-2.5">{dash(r.title)}<div className="text-support text-text-secondary">{dash(r.subject)}</div>{r.attachment && <FileLink label="Attachment" load={() => fetchHomeworkFile(r.id)} />}</td>
                  <td className="px-4 py-2.5">{cls(r)}</td><td className="px-4 py-2.5">{r.submission_date ? fmtDate(r.submission_date) : '-'}</td>
                  <td className="px-4 py-2.5"><Input aria-label={`Remarks for ${r.student}`} maxLength={50} value={remarks[r.id] ?? ''} onChange={(e) => setRemarks((s) => ({ ...s, [r.id]: e.target.value }))} placeholder="Optional" /></td>
                  <td className="px-4 py-2.5"><RowFile label={`File of ${r.student}`} file={files[r.id]} onChange={(f) => { setFiles((s) => ({ ...s, [r.id]: f })); if (f) setPicked((s) => (s.includes(r.id) ? s : [...s, r.id])); }} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </TableCard>
    </div>
  );
}

/* ───────────── Assignment submission (read-only status) ───────────── */
export function AssignmentSubmissionScreen() {
  const { ready } = useLmsLookups();
  const pick = useClassPick();
  const [status, setStatus] = React.useState(NONE);
  const have = !!pick.standard;
  const params = { standard_id: pick.standard, division_id: pick.division, subject_id: pick.subject, status: status === NONE ? undefined : status };
  const q = useQuery({ queryKey: ['live', 'lms-assignments', 'status', params], queryFn: () => fetchAssignments(params), enabled: ready && have });
  return (
    <div className="space-y-4">
      <p className="text-sm text-text-secondary">Which students have handed in their assignment. Students upload their work from the student app.</p>
      {pick.picker}
      <div className="max-w-xs"><Field label="Status">{(a) => <Select {...a} value={status} onValueChange={setStatus} options={[{ value: NONE, label: 'All' }, { value: 'Y', label: 'Handed in' }, { value: 'N', label: 'Not handed in' }]} />}</Field></div>
      <TableCard loading={!ready || (have && q.isLoading)} error={q.error as Error | null} onRetry={() => q.refetch()} empty={!have || (q.data ?? []).length === 0}
        emptyTitle={have ? 'No assignments' : 'Choose a semester'} emptyText={have ? 'No assignment matches these filters.' : 'The assignments of the semester you pick appear here.'}>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm tabular" style={{ minWidth: '48rem' }}>
            <thead className={THEAD}><tr><th className={th}>Student</th><th className={th}>Assignment</th><th className={th}>Semester</th><th className={th}>Due</th><th className={th}>Status</th><th className={th}>Handed in on</th><th className={th}>File</th></tr></thead>
            <tbody className="divide-y divide-border">
              {(q.data ?? []).map((r) => (
                <tr key={r.id} className="hover:bg-background/60">
                  <td className="px-4 py-2.5 font-medium text-navy">{r.student}<div className="text-support font-normal text-text-secondary">{dash(r.enrollment_no)}</div></td>
                  <td className="px-4 py-2.5">{dash(r.title)}<div className="text-support text-text-secondary">{dash(r.subject)}</div>{r.attachment && <FileLink label="Attachment" load={() => fetchAssignmentFile(r.id, 'attachment')} />}</td>
                  <td className="px-4 py-2.5">{cls(r)}</td><td className="px-4 py-2.5">{r.submission_date ? fmtDate(r.submission_date) : '-'}</td>
                  <td className="px-4 py-2.5"><StatusBadge status={r.submitted ? 'Completed' : 'Pending'} /></td><td className="px-4 py-2.5">{r.student_submitted_date ? fmtDate(r.student_submitted_date) : '-'}</td>
                  <td className="px-4 py-2.5">{r.submission_file ? <FileLink label="Download" load={() => fetchAssignmentFile(r.id)} /> : '-'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </TableCard>
    </div>
  );
}

/* ───────────── Review submitted assignments ───────────── */
export function AnnotateAssignmentScreen() {
  const qc = useQueryClient();
  const { ready } = useLmsLookups();
  const pick = useClassPick();
  const have = !!pick.standard;
  const params = { standard_id: pick.standard, division_id: pick.division, subject_id: pick.subject, status: 'Y' };
  const q = useQuery({ queryKey: ['live', 'lms-assignments', 'review', params], queryFn: () => fetchAssignments(params), enabled: ready && have });
  const [target, setTarget] = React.useState<AssignmentRow | null>(null);
  const [remarks, setRemarks] = React.useState('');
  const [saving, setSaving] = React.useState(false);
  return (
    <div className="space-y-4">
      <p className="text-sm text-text-secondary">Assignments students have handed in. Add your remarks to each. Marking up the student&apos;s file is not available here.</p>
      {pick.picker}
      <TableCard loading={!ready || (have && q.isLoading)} error={q.error as Error | null} onRetry={() => q.refetch()} empty={!have || (q.data ?? []).length === 0}
        emptyTitle={have ? 'Nothing to review' : 'Choose a semester'} emptyText={have ? 'No student of this semester has handed in an assignment.' : 'The handed-in assignments of the semester you pick appear here.'}>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm tabular" style={{ minWidth: '50rem' }}>
            <thead className={THEAD}><tr><th className={th}>Student</th><th className={th}>Assignment</th><th className={th}>Semester</th><th className={th}>Handed in</th><th className={th}>Review</th><th className={`${th} text-right`}>Actions</th></tr></thead>
            <tbody className="divide-y divide-border">
              {(q.data ?? []).map((r) => (
                <tr key={r.id} className="hover:bg-background/60">
                  <td className="px-4 py-2.5 font-medium text-navy">{r.student}<div className="text-support font-normal text-text-secondary">{dash(r.enrollment_no)}</div></td>
                  <td className="px-4 py-2.5">{dash(r.title)}<div className="text-support text-text-secondary">{dash(r.subject)}</div>{r.attachment && <FileLink label="Attachment" load={() => fetchAssignmentFile(r.id, 'attachment')} />}</td>
                  <td className="px-4 py-2.5">{cls(r)}</td><td className="px-4 py-2.5">{r.student_submitted_date ? fmtDate(r.student_submitted_date) : '-'}{r.submission_file && <div><FileLink label="Submitted file" load={() => fetchAssignmentFile(r.id)} /></div>}</td>
                  <td className="px-4 py-2.5"><StatusBadge status={r.reviewed ? 'Completed' : 'Pending'} />{r.teacher_remarks && <div className="mt-1 line-clamp-1 text-support text-text-secondary">{r.teacher_remarks}</div>}</td>
                  <td className="px-4 py-2.5 text-right"><Button size="sm" variant="outline" onClick={() => { setTarget(r); setRemarks(r.teacher_remarks ?? ''); }}>{r.reviewed ? 'Edit review' : 'Review'}</Button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </TableCard>
      <FormDialog open={!!target} title={target ? `Review: ${target.student}` : 'Review'} onClose={() => setTarget(null)} saving={saving}
        onSubmit={async (e) => {
          e.preventDefault(); if (!target) return; setSaving(true);
          const ok = await run(() => reviewAssignment(target.id, remarks), qc, ['lms-assignments'], 'Saved');
          setSaving(false); if (ok) setTarget(null);
        }}>
        {target && <p className="text-sm text-text-secondary"><Badge variant="neutral">{dash(target.title)}</Badge> handed in {target.student_submitted_date ? fmtDate(target.student_submitted_date) : ''}</p>}
        <Field label="Remarks" required>{(a) => <Textarea {...a} rows={4} required maxLength={250} value={remarks} onChange={(e) => setRemarks(e.target.value)} />}</Field>
      </FormDialog>
    </div>
  );
}
