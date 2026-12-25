'use client';
import * as React from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Plus, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { DatePicker } from '@/components/ui/pickers';
import { FormDialog } from '@/features/exam/common';
import { day } from '@/features/finance/deposit/common';
import { OpenFile, today } from '@/features/office/common';
import { ConfirmDelete } from '@/features/transport/master-screen';
import { deleteExamSchedule, fetchExamSchedules, saveExamSchedule, type ExamScheduleRow } from '@/services/comm-content';
import { toast } from '@/stores/toast-store';
import { ClassTargets, EMPTY_TARGETS, FILE_INPUT, ListCard, ListFilters, MB, readUpload, saveError, targetBody, TD, TH, useListState } from './common';

/** Exam timetables shown to students in the app (legacy: exam_schedule). */
export function ExamScheduleScreen() {
  const list = useListState();
  const qc = useQueryClient();
  const [adding, setAdding] = React.useState(false);
  const [removing, setRemoving] = React.useState<ExamScheduleRow | null>(null);
  const q = useQuery({ queryKey: ['live', 'comm-exam-schedules', list.institute_id, list.syear, list.term_id, list.params], queryFn: () => fetchExamSchedules(list.params), enabled: list.ready, staleTime: 0, retry: false });
  const refresh = () => qc.invalidateQueries({ queryKey: ['live', 'comm-exam-schedules'] });
  return (
    <div className="space-y-4">
      <ListFilters scope={list.scope} onScope={list.setScope} search={list.search} onSearch={list.setSearch} placeholder="Search title"
        action={<Button onClick={() => setAdding(true)}><Plus className="size-3.5" />Add exam schedule</Button>} />
      <ListCard query={q} list={list} rows={q.data?.data} meta={q.data?.meta} filtered={list.filtered}
        empty={{ title: 'No exam schedules yet', description: 'Upload the timetable of an exam for the classes that sit it.' }}
        head={<><th className={TH}>Date</th><th className={TH}>Title</th><th className={TH}>Semester</th><th className={TH}>Division</th><th className={TH}>File</th><th className={`${TH} w-16 text-right`}>Actions</th></>}
        row={(r) => (
          <tr key={r.id} className="hover:bg-background/60">
            <td className={`${TD} whitespace-nowrap`}>{day(r.date)}</td>
            <td className={`${TD} font-medium`}>{r.title}</td>
            <td className={TD}>{r.standard}</td>
            <td className={TD}>{r.division ?? '-'}</td>
            <td className={TD}>{r.has_file ? <OpenFile path={`comm/exam-schedules/${r.id}/file`} type={r.file_type} /> : '-'}</td>
            <td className={`${TD} text-right`}><Button size="sm" variant="ghost" aria-label={`Delete schedule ${r.title}`} onClick={() => setRemoving(r)}><Trash2 className="size-3.5" /></Button></td>
          </tr>
        )} />
      {adding && <AddDialog onClose={() => setAdding(false)} onSaved={() => { setAdding(false); refresh(); }} />}
      <ConfirmDelete open={!!removing} noun="exam schedule" onClose={() => setRemoving(null)} onConfirm={async () => {
        if (!removing) return;
        try { toast.success('Deleted', (await deleteExamSchedule(removing.id)).message); refresh(); } catch (err) { toast.error('Not deleted', (err as Error).message); }
      }} />
    </div>
  );
}

function AddDialog({ onClose, onSaved }: { onClose: () => void; onSaved: () => void }) {
  const [date, setDate] = React.useState(today());
  const [title, setTitle] = React.useState('');
  const [targets, setTargets] = React.useState(EMPTY_TARGETS);
  const [file, setFile] = React.useState<File | null>(null);
  const [errors, setErrors] = React.useState<Record<string, string>>({});
  const [saving, setSaving] = React.useState(false);
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const bad: Record<string, string> = {};
    if (!title.trim()) bad.title = 'Title is required.';
    if (file && file.size > 4 * MB) bad.file = 'The file is larger than 4 MB.';
    const cls = targetBody(targets, bad);
    setErrors(bad);
    if (Object.keys(bad).length) return;
    setSaving(true);
    try {
      toast.success('Saved', (await saveExamSchedule({ date, title: title.trim(), ...cls, file: file ? await readUpload(file) : undefined })).message);
      onSaved();
    } catch (err) { saveError(err, setErrors); } finally { setSaving(false); }
  };
  return (
    <FormDialog open size="lg" title="Add exam schedule" onClose={onClose} onSubmit={submit} saving={saving}>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Date" required error={errors.date}>{(a) => <DatePicker id={a.id} value={date} onValueChange={setDate} />}</Field>
        <Field label="Title" required error={errors.title}>{(a) => <Input {...a} maxLength={250} value={title} onChange={(e) => setTitle(e.target.value)} />}</Field>
      </div>
      <ClassTargets value={targets} onChange={setTargets} errors={errors} />
      <Field label="File" error={errors.file} helper="PDF, JPG or PNG, up to 4 MB.">{(a) => <input {...a} type="file" accept="application/pdf,image/jpeg,image/png" className={FILE_INPUT} onChange={(e) => setFile(e.target.files?.[0] ?? null)} />}</Field>
    </FormDialog>
  );
}
