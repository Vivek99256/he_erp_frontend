'use client';
import * as React from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Alert } from '@/components/ui/alert';
import { Card } from '@/components/ui/card';
import { Field } from '@/components/ui/field';
import { Input, Textarea } from '@/components/ui/input';
import { DatePicker } from '@/components/ui/pickers';
import { Select } from '@/components/ui/select';
import { ConfirmDelete } from '@/features/transport/master-screen';
import { TableCard, THEAD, th } from '@/features/hrms/shared';
import { ALL, FormDialog, Header, RowActions, run } from '@/features/exam/common';
import { useLive } from '@/hooks/use-live';
import { fmtDate, fmtInt } from '@/lib/mock/gen';
import { cn } from '@/lib/utils';
import { toast } from '@/stores/toast-store';
import { addFeedback, deleteFeedback, fetchFeedback, fetchFeedbackLookups, updateFeedback, type Feedback, type FeedbackKind } from '@/services/obe-feedback';

const today = () => new Date().toISOString().slice(0, 10);
const LABELS = ['Poor', 'Fair', 'Good', 'Very good', 'Excellent'];

interface Cfg {
  title: string; note: string; nameLabel: string; namePlaceholder: string;
  extra: ('designation' | 'organization' | 'email' | 'phone' | 'batch_year' | 'course' | 'person_name')[]; labels: Record<string, string>; detail: (f: Feedback) => string;
}
const CFG: Record<FeedbackKind, Cfg> = {
  alumni: {
    title: 'Alumni feedback', note: 'Ask past students how well the programme prepared them. Each programme outcome is rated 1 to 5.', nameLabel: 'Alumnus name', namePlaceholder: 'Full name',
    extra: ['batch_year', 'organization', 'designation', 'email', 'phone'], labels: { batch_year: 'Year of passing', organization: 'Working at', designation: 'Designation' },
    detail: (f) => [f.batch_year ? `Batch ${f.batch_year}` : '', f.organization, f.designation].filter(Boolean).join(' · '),
  },
  hod: {
    title: 'HOD feedback', note: 'Head of department feedback on how well the programme outcomes are met. Each outcome is rated 1 to 5.', nameLabel: 'HOD name', namePlaceholder: 'Full name',
    extra: ['designation', 'course'], labels: { course: 'Course or area (optional)' }, detail: (f) => [f.course, f.designation].filter(Boolean).join(' · '),
  },
  principal: {
    title: 'Principal feedback', note: 'Principal feedback on how well the programme outcomes are met. Each outcome is rated 1 to 5.', nameLabel: 'Principal name', namePlaceholder: 'Full name',
    extra: ['designation', 'course'], labels: { course: 'Course or area (optional)' }, detail: (f) => [f.course, f.designation].filter(Boolean).join(' · '),
  },
  employer: {
    title: 'Employer feedback', note: 'Employers rate the graduates they have hired against each programme outcome, 1 to 5.', nameLabel: 'Contact person', namePlaceholder: 'Full name',
    extra: ['organization', 'designation', 'email', 'phone', 'person_name', 'batch_year'], labels: { organization: 'Organisation', person_name: 'Alumnus assessed (optional)', batch_year: 'Alumnus joined in (optional)' },
    detail: (f) => [f.organization, f.person_name ? `About ${f.person_name}` : '', f.designation].filter(Boolean).join(' · '),
  },
};
const FIELD_LABEL: Record<string, string> = { designation: 'Designation', organization: 'Organisation', email: 'Email', phone: 'Phone', batch_year: 'Year', course: 'Course', person_name: 'Alumnus' };

const blank = { grade_id: '', feedback_date: today(), respondent_name: '', designation: '', organization: '', email: '', phone: '', batch_year: '', course: '', person_name: '', comment: '' };

/** 1 to 5 picker; the number is shown with its word so colour is not the only cue. */
function RatingPick({ label, value, onChange }: { label: string; value: number; onChange: (n: number) => void }) {
  return (
    <div role="group" aria-label={label} className="flex flex-wrap gap-1">
      {[1, 2, 3, 4, 5].map((n) => (
        <button key={n} type="button" aria-pressed={value === n} title={LABELS[n - 1]} onClick={() => onChange(value === n ? 0 : n)}
          className={cn('h-8 min-w-9 rounded-control border px-2 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary',
            value === n ? 'border-primary bg-primary text-white' : 'border-border bg-surface text-foreground hover:border-sky')}>{n}</button>
      ))}
    </div>
  );
}

function Bar({ value }: { value: number | null }) {
  return (
    <div className="flex items-center gap-2">
      <div className="h-2 w-28 overflow-hidden rounded-full bg-background" aria-hidden><div className="h-full rounded-full bg-primary" style={{ width: `${value ? (value / 5) * 100 : 0}%` }} /></div>
      <span className="w-12 text-right tabular">{value == null ? '-' : value.toFixed(2)}</span>
    </div>
  );
}

function FeedbackScreen({ kind }: { kind: FeedbackKind }) {
  const cfg = CFG[kind];
  const qc = useQueryClient();
  const { ready, institute_id, syear } = useLive();
  const [grade, setGrade] = React.useState(ALL);
  const lk = useQuery({ queryKey: ['live', 'obe-feedback-lookups', institute_id], queryFn: () => fetchFeedbackLookups(), enabled: ready });
  const list = useQuery({ queryKey: ['live', 'obe-feedback', kind, institute_id, syear, grade], queryFn: () => fetchFeedback(kind, grade === ALL ? undefined : Number(grade)), enabled: ready });
  const [editing, setEditing] = React.useState<Feedback | 'new' | null>(null);
  const [form, setForm] = React.useState(blank);
  const [ratings, setRatings] = React.useState<Record<number, number>>({});
  const [saving, setSaving] = React.useState(false);
  const [removing, setRemoving] = React.useState<Feedback | null>(null);
  const out = useQuery({ queryKey: ['live', 'obe-feedback-outcomes', form.grade_id], queryFn: () => fetchFeedbackLookups(Number(form.grade_id)), enabled: ready && !!editing && !!form.grade_id });
  const outcomes = out.data?.outcomes ?? [];
  const rows = list.data?.data ?? [];
  const sm = list.data?.summary ?? null;
  const grades = lk.data?.grades ?? [];

  const open = (f: Feedback | 'new') => {
    setEditing(f);
    setRatings(f === 'new' ? {} : Object.fromEntries(f.ratings.map((r) => [r.outcome_id, r.rating])));
    setForm(f === 'new'
      ? { ...blank, feedback_date: today(), grade_id: grade === ALL ? '' : grade }
      : { grade_id: String(f.grade_id), feedback_date: f.feedback_date, respondent_name: f.respondent_name, designation: f.designation ?? '', organization: f.organization ?? '', email: f.email ?? '', phone: f.phone ?? '', batch_year: f.batch_year ? String(f.batch_year) : '', course: f.course ?? '', person_name: f.person_name ?? '', comment: f.comment ?? '' });
  };
  const rated = outcomes.filter((o) => ratings[o.id]);
  const set = (k: keyof typeof blank) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setForm((s) => ({ ...s, [k]: e.target.value }));
  const setAll = (n: number) => setRatings(Object.fromEntries(outcomes.map((o) => [o.id, n])));

  return (
    <div className="space-y-4">
      <Header note={cfg.note} label="Add feedback" onAdd={() => open('new')} disabled={!ready} />
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Field label="Programme">{(a) => <Select {...a} value={grade} onValueChange={setGrade} options={[{ value: ALL, label: 'All programmes' }, ...grades.map((g) => ({ value: String(g.id), label: g.name }))]} />}</Field>
      </div>

      {grade === ALL ? <Alert variant="info" title="Choose a programme to see the outcome-wise average">Averages are worked out per programme, because each programme has its own outcomes.</Alert> : sm && (
        <Card className="overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border px-4 py-3">
            <h3 className="text-section text-navy">Average rating by programme outcome</h3>
            <p className="text-sm text-text-secondary">{fmtInt(sm.responses)} {sm.responses === 1 ? 'response' : 'responses'}{sm.average != null && <> · overall {sm.average.toFixed(2)} out of 5</>}</p>
          </div>
          {sm.outcomes.length === 0 ? <p className="px-4 py-6 text-sm text-text-secondary">This programme has no outcomes yet. Add them in Program Outcome first.</p> : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[34rem] text-left text-sm tabular">
                <thead className={THEAD}><tr><th className={th}>Outcome</th><th className={th}>Average (out of 5)</th><th className={`${th} text-right`}>Responses</th></tr></thead>
                <tbody className="divide-y divide-border">
                  {sm.outcomes.map((o) => (
                    <tr key={o.id}><td className="px-4 py-2"><span className="font-medium text-navy">{o.short_code}</span><span className="ml-2 line-clamp-1 text-text-secondary">{o.title}</span></td><td className="px-4 py-2"><Bar value={o.average} /></td><td className="px-4 py-2 text-right">{fmtInt(o.responses)}</td></tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      )}

      <TableCard loading={!ready || list.isLoading} error={list.error as Error | null} onRetry={() => list.refetch()} empty={rows.length === 0} emptyTitle="No feedback yet" emptyText="Add the first response for this academic year.">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[52rem] text-left text-sm tabular">
            <thead className={THEAD}><tr><th className={th}>Date</th><th className={th}>{kind === 'employer' ? 'Employer' : 'Given by'}</th><th className={th}>Programme</th><th className={`${th} text-right`}>Average rating</th><th className={th}>Comment</th><th className={`${th} text-right`}>Actions</th></tr></thead>
            <tbody className="divide-y divide-border">
              {rows.map((r) => (
                <tr key={r.id} className="align-top hover:bg-background/60">
                  <td className="px-4 py-2.5">{fmtDate(r.feedback_date)}</td>
                  <td className="px-4 py-2.5"><span className="font-medium text-navy">{r.respondent_name}</span>{cfg.detail(r) && <span className="block text-support text-text-secondary">{cfg.detail(r)}</span>}</td>
                  <td className="px-4 py-2.5">{r.grade ?? '-'}</td>
                  <td className="px-4 py-2.5 text-right">{r.average_rating.toFixed(2)}<span className="block text-support text-text-secondary">{fmtInt(r.ratings.length)} outcomes rated</span></td>
                  <td className="max-w-xs px-4 py-2.5 text-text-secondary">{r.comment ?? '-'}</td>
                  <td className="px-4 py-2.5 text-right"><RowActions noun="feedback" onEdit={() => open(r)} onDelete={() => setRemoving(r)} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </TableCard>

      <FormDialog
        open={!!editing} size="lg" title={`${editing === 'new' ? 'Add' : 'Edit'} ${cfg.title.toLowerCase()}`} onClose={() => setEditing(null)} saving={saving}
        onSubmit={async (e) => {
          e.preventDefault();
          if (rated.length === 0) { toast.error('Not saved', 'Rate at least one programme outcome.'); return; }
          setSaving(true);
          const body = {
            grade_id: Number(form.grade_id), feedback_date: form.feedback_date, respondent_name: form.respondent_name.trim(), designation: form.designation.trim(), organization: form.organization.trim(),
            email: form.email.trim(), phone: form.phone.trim(), batch_year: form.batch_year === '' ? ('' as const) : Number(form.batch_year), course: form.course.trim(), person_name: form.person_name.trim(),
            comment: form.comment.trim(), ratings: rated.map((o) => ({ outcome_id: o.id, rating: ratings[o.id] })),
          };
          const ok = editing === 'new' ? await run(() => addFeedback(kind, body), qc, ['obe-feedback'], 'Saved') : await run(() => updateFeedback(kind, (editing as Feedback).id, body), qc, ['obe-feedback'], 'Saved');
          setSaving(false); if (ok) setEditing(null);
        }}
     >
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Programme" required>{(a) => <Select {...a} value={form.grade_id || undefined} placeholder="Choose a programme" onValueChange={(v) => { setForm((s) => ({ ...s, grade_id: v })); setRatings({}); }} options={grades.map((g) => ({ value: String(g.id), label: g.name }))} />}</Field>
          <Field label="Feedback date" required>{(a) => <DatePicker id={a.id} value={form.feedback_date} max={today()} onValueChange={(v) => setForm((s) => ({ ...s, feedback_date: v }))} />}</Field>
          <Field label={cfg.nameLabel} required>{(a) => <Input {...a} required maxLength={150} value={form.respondent_name} onChange={set('respondent_name')} placeholder={cfg.namePlaceholder} />}</Field>
          {cfg.extra.map((f) => (
            <Field key={f} label={cfg.labels[f] ?? FIELD_LABEL[f]} required={kind === 'employer' && f === 'organization'}>
              {(a) => <Input {...a} required={kind === 'employer' && f === 'organization'} type={f === 'email' ? 'email' : f === 'batch_year' ? 'number' : 'text'} min={f === 'batch_year' ? 1950 : undefined} max={f === 'batch_year' ? new Date().getFullYear() + 1 : undefined} maxLength={f === 'phone' ? 20 : 200} value={form[f]} onChange={set(f)} />}
            </Field>
          ))}
        </div>

        <section className="space-y-2" aria-label="Ratings">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h4 className="text-sm font-semibold text-navy">Rate each programme outcome <span className="font-normal text-text-secondary">(1 = Poor, 5 = Excellent)</span></h4>
            {outcomes.length > 0 && <div className="flex items-center gap-2 text-support text-text-secondary">Set all to <RatingPick label="Set all outcomes to" value={0} onChange={(n) => n && setAll(n)} /></div>}
          </div>
          {!form.grade_id ? <p className="text-sm text-text-secondary">Choose a programme to see its outcomes.</p> : out.isLoading ? <p className="text-sm text-text-secondary">Loading outcomes…</p> : outcomes.length === 0 ? (
            <Alert variant="warning" title="No outcomes for this programme">Add programme outcomes in Program Outcome before collecting feedback.</Alert>
          ) : (
            <ul className="max-h-72 divide-y divide-border overflow-y-auto rounded-control border border-border">
              {outcomes.map((o) => (
                <li key={o.id} className="flex flex-wrap items-center justify-between gap-2 px-3 py-2">
                  <p className="min-w-0 flex-1 text-sm"><span className="font-medium text-navy">{o.short_code}</span><span className="ml-2 text-text-secondary">{o.title.length > 140 ? `${o.title.slice(0, 140)}…` : o.title}</span></p>
                  <RatingPick label={`Rating for ${o.short_code}`} value={ratings[o.id] ?? 0} onChange={(n) => setRatings((s) => ({ ...s, [o.id]: n }))} />
                </li>
              ))}
            </ul>
          )}
          {outcomes.length > 0 && <p className="text-support text-text-secondary">{fmtInt(rated.length)} of {fmtInt(outcomes.length)} outcomes rated. Outcomes left unrated are not counted in the averages.</p>}
        </section>

        <Field label="Comment">{(a) => <Textarea {...a} rows={3} maxLength={1000} value={form.comment} onChange={set('comment')} className="w-full rounded-control border border-border bg-surface px-3 py-2 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary" />}</Field>
      </FormDialog>
      <ConfirmDelete open={!!removing} noun="feedback" onClose={() => setRemoving(null)} onConfirm={async () => { if (removing) await run(() => deleteFeedback(kind, removing.id), qc, ['obe-feedback'], 'Deleted'); }} />
    </div>
  );
}

export const AlumniFeedbackScreen = () => <FeedbackScreen kind="alumni" />;
export const HodFeedbackScreen = () => <FeedbackScreen kind="hod" />;
export const PrincipalFeedbackScreen = () => <FeedbackScreen kind="principal" />;
export const EmployerFeedbackScreen = () => <FeedbackScreen kind="employer" />;
