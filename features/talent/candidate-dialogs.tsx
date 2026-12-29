'use client';
import * as React from 'react';
import { useQuery } from '@tanstack/react-query';
import { Download, Mail, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { ConfirmDialog, Dialog, DialogContent } from '@/components/ui/dialog';
import { Field } from '@/components/ui/field';
import { Input, Textarea } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { ErrorState } from '@/components/ui/states';
import { fmtDate } from '@/lib/mock/gen';
import { RESUME_ACCEPT, readResume } from '@/lib/resume-file';
import { addCandidate, deleteCandidate, emailCandidates, fetchCandidate, fetchResume, updateCandidates, type Posting } from '@/services/recruitment';
import { toast } from '@/stores/toast-store';
import { Loading } from '@/features/competency/shared';
import { NONE, words } from './posting-form';

export const STAGES = [
  { value: 'applied', label: 'Applied' }, { value: 'screening', label: 'Screening' }, { value: 'shortlisted', label: 'Shortlisted' }, { value: 'interview', label: 'Interview' },
  { value: 'offer', label: 'Offer' }, { value: 'hired', label: 'Hired' }, { value: 'rejected', label: 'Rejected' },
];
export const stageLabel = (value: string) => STAGES.find((s) => s.value === value)?.label ?? value;
type Run = (action: () => Promise<{ message: string }>) => Promise<boolean>;

/** The résumé is private, so it is fetched with the signed-in call and saved from the browser. */
async function downloadResume(id: number) {
  try {
    const file = await fetchResume(id);
    const bytes = Uint8Array.from(atob(file.data), (c) => c.charCodeAt(0));
    const url = URL.createObjectURL(new Blob([bytes]));
    const a = document.createElement('a'); a.href = url; a.download = file.name; a.click(); URL.revokeObjectURL(url);
  } catch (e) { toast.error((e as Error).message); }
}

export function CandidateDialog({ id, run, onEmail, onClose }: { id: number; run: Run; onEmail: (id: number) => void; onClose: () => void }) {
  const q = useQuery({ queryKey: ['live', 'candidate', id], queryFn: () => fetchCandidate(id) });
  const [note, setNote] = React.useState('');
  const [removing, setRemoving] = React.useState(false);
  const c = q.data;
  const facts = c ? [
    ['Applied for', c.job_title], ['E-mail', c.email], ['Mobile', c.mobile], ['Current location', c.current_location], ['Experience', c.experience], ['Education', c.education],
    ['Expected salary', c.expected_salary], ['Skills', c.skills], ['Certifications', c.certifications], ['Source', c.source], ['Recruiter', c.recruiter], ['Tags', c.tags],
    ['Applied on', c.applied_date ? fmtDate(c.applied_date) : null], ['May keep details for later', c.consent_to_retain ? 'Yes' : 'No'],
  ].filter(([, v]) => v) : [];

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent size="lg" title={c ? `${c.first_name} ${c.last_name}` : 'Candidate'} description={c ? stageLabel(c.status) : ''}>
        {q.isError ? <ErrorState description={(q.error as Error).message} onRetry={() => q.refetch()} /> : !c ? <Loading /> : (
          <div className="max-h-[70vh] space-y-3 overflow-y-auto px-0.5 text-sm">
            <div className="flex flex-wrap items-center gap-2">
              <Select className="w-48" aria-label="Stage" value={c.status} onValueChange={(status) => run(() => updateCandidates({ ids: [c.id], status }))} options={STAGES} />
              {c.has_resume && <Button variant="outline" onClick={() => downloadResume(c.id)}><Download />Résumé</Button>}
              <Button variant="outline" onClick={() => onEmail(c.id)}><Mail />Send e-mail</Button>
              <Button variant="outline" onClick={() => setRemoving(true)}><Trash2 />Remove</Button>
            </div>
            <dl className="grid gap-x-4 gap-y-2 sm:grid-cols-2">
              {facts.map(([label, value]) => <div key={label as string}><dt className="text-support text-text-secondary">{label}</dt><dd className="whitespace-pre-line break-words text-navy">{value}</dd></div>)}
            </dl>
            <Field label="Add a note">{(f) => <Textarea {...f} rows={2} maxLength={2000} value={note} onChange={(e) => setNote(e.target.value)} />}</Field>
            <div className="flex justify-end"><Button size="sm" disabled={!note.trim()} onClick={async () => { if (await run(() => updateCandidates({ ids: [c.id], note: note.trim() }))) setNote(''); }}>Save note</Button></div>
            <ul className="divide-y divide-border">
              {c.history.map((h) => (
                <li key={h.id} className="py-1.5"><span className="text-navy">{h.kind === 'email' ? `E-mail sent: ${h.detail}` : h.detail}</span>
                  <span className="block text-support text-text-secondary">{fmtDate(h.created_at)}{h.first_name ? ` · ${h.first_name} ${h.last_name ?? ''}` : ''}</span></li>
              ))}
            </ul>
          </div>
        )}
        <ConfirmDialog open={removing} onOpenChange={setRemoving} title="Remove this candidate?" description="The résumé file is deleted too." confirmLabel="Remove" destructive
          onConfirm={async () => { if (await run(() => deleteCandidate(id))) onClose(); }} />
      </DialogContent>
    </Dialog>
  );
}

export function EmailDialog({ ids, run, onClose }: { ids: number[]; run: Run; onClose: () => void }) {
  const [subject, setSubject] = React.useState('');
  const [body, setBody] = React.useState('Dear {name},\n\n');
  const [busy, setBusy] = React.useState(false);
  const send = async () => {
    setBusy(true);
    const ok = await run(() => emailCandidates(ids, subject.trim(), body));
    setBusy(false);
    if (ok) onClose();
  };

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent size="lg" title="Send e-mail" description={`A real e-mail goes to ${ids.length} candidate(s). Write {name} where the first name should appear.`}>
        <div className="space-y-3">
          <Field label="Subject" required>{(f) => <Input {...f} maxLength={191} value={subject} onChange={(e) => setSubject(e.target.value)} />}</Field>
          <Field label="Message" required>{(f) => <Textarea {...f} rows={8} maxLength={5000} value={body} onChange={(e) => setBody(e.target.value)} />}</Field>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={onClose}>Cancel</Button>
            <Button loading={busy} disabled={!subject.trim() || !body.trim() || ids.length > 50} onClick={send}><Mail />Send to {ids.length}</Button>
          </div>
          {ids.length > 50 && <p className="text-support text-danger">Send to at most 50 candidates at a time.</p>}
        </div>
      </DialogContent>
    </Dialog>
  );
}

export function AddCandidateDialog({ postings, run, onClose }: { postings: Posting[]; run: Run; onClose: () => void }) {
  const [v, setV] = React.useState({ job_id: NONE, first_name: '', last_name: '', email: '', mobile: '', current_location: '', experience: '', education: '', work_mode: NONE, skills: '' });
  const [resume, setResume] = React.useState<File | null>(null);
  const [busy, setBusy] = React.useState(false);
  const set = (patch: Partial<typeof v>) => setV((s) => ({ ...s, ...patch }));
  const save = async () => {
    setBusy(true);
    const ok = await run(async () => addCandidate({ ...v, job_id: Number(v.job_id), work_mode: v.work_mode === NONE ? null : v.work_mode, resume: resume ? await readResume(resume) : null }));
    setBusy(false);
    if (ok) onClose();
  };
  const text = (label: string, key: keyof typeof v, required = false, type = 'text') => (
    <Field label={label} required={required}>{(f) => <Input {...f} type={type} maxLength={key === 'mobile' ? 20 : 191} value={v[key]} onChange={(e) => set({ [key]: e.target.value })} />}</Field>
  );

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent size="lg" title="Add candidate" description="For somebody who applied outside the careers page.">
        <div className="max-h-[70vh] space-y-3 overflow-y-auto px-0.5">
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Job opening" required>{(f) => <Select {...f} value={v.job_id} onValueChange={(job_id) => set({ job_id })} options={[{ value: NONE, label: 'Choose' }, ...postings.map((p) => ({ value: String(p.id), label: p.title }))]} />}</Field>
            {text('First name', 'first_name', true)}
            {text('Last name', 'last_name', true)}
            {text('E-mail', 'email', true, 'email')}
            {text('Mobile', 'mobile', true, 'tel')}
            {text('Current location', 'current_location')}
            {text('Experience', 'experience')}
            {text('Education', 'education')}
            <Field label="Work mode">{(f) => <Select {...f} value={v.work_mode} onValueChange={(work_mode) => set({ work_mode })} options={words(['onsite', 'hybrid', 'remote'], 'Not set')} />}</Field>
            <Field label="Résumé (PDF or Word, 5 MB)">{(f) => <Input {...f} type="file" accept={RESUME_ACCEPT} onChange={(e) => setResume(e.target.files?.[0] ?? null)} />}</Field>
          </div>
          <Field label="Skills">{(f) => <Textarea {...f} rows={2} maxLength={2000} value={v.skills} onChange={(e) => set({ skills: e.target.value })} />}</Field>
        </div>
        <div className="flex justify-end gap-2 pt-3">
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button loading={busy} disabled={v.job_id === NONE || !v.first_name.trim() || !v.last_name.trim() || !v.email.trim() || !v.mobile.trim()} onClick={save}>Add candidate</Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
