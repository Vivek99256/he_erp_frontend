'use client';
import * as React from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Award, CheckCircle2, Lock, Plus, Save, Send } from 'lucide-react';
import { LogbookTimeline } from '@/components/internships/logbook-timeline';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Alert } from '@/components/ui/alert';
import { Card } from '@/components/ui/card';
import { Checkbox, OptionLabel } from '@/components/ui/checkbox';
import { Field } from '@/components/ui/field';
import { Input, Textarea } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { useLive } from '@/hooks/use-live';
import { LiveError } from '@/lib/api/live';
import { toast } from '@/stores/toast-store';
import {
  addLogbookEntry,
  completeInternship,
  fetchEvaluation,
  fetchLogbook,
  fetchViva,
  reviewLogbookEntry,
  saveEvaluation,
  saveViva,
  type InternshipRecordRow,
} from '@/services/internships';

/** INS-073 Logbook panel: renders daily or weekly diary per policy cadence, or hidden notice if cadence=none. */
export function LogbookPanel({ record }: { record: InternshipRecordRow }) {
  const qc = useQueryClient();
  const { ready } = useLive();
  const [saving, setSaving] = React.useState(false);
  const [form, setForm] = React.useState({
    entry_date: new Date().toLocaleDateString('en-CA'),
    week_number: 1,
    hours_spent: 40,
    skills_applied: '',
    summary: '',
  });

  const q = useQuery({
    queryKey: ['live', 'internships', 'logbook', record.id],
    queryFn: () => fetchLogbook(record.id),
    enabled: ready,
  });

  if (record.policy.logbook_cadence === 'none') {
    return (
      <Card className="p-6 text-center">
        <p className="text-sm font-semibold text-navy">Logbook disabled by policy</p>
        <p className="mt-1 text-support text-text-secondary">
          {record.type_name} has logbook cadence set to <strong>none</strong> in INS-068 Policy Config.
        </p>
      </Card>
    );
  }

  if (q.isLoading) return <Skeleton className="h-48 w-full rounded-card" />;
  const data = q.data;

  const submitEntry = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.summary.trim()) {
      toast.warning('Enter work summary');
      return;
    }
    setSaving(true);
    try {
      const res = await addLogbookEntry(record.id, {
        ...form,
        week_number: record.policy.logbook_cadence === 'weekly' ? form.week_number : null,
      });
      toast.success('Logbook saved', res.message);
      setForm({ ...form, summary: '', skills_applied: '' });
      q.refetch();
      qc.invalidateQueries({ queryKey: ['live', 'internships', 'dashboard'] });
    } catch (err) {
      toast.error('Failed to add entry', (err as Error).message);
    } finally {
      setSaving(false);
    }
  };

  const review = async (entryId: number, mentor_status: 'approved' | 'returned', mentor_remark?: string) => {
    setSaving(true);
    try {
      const res = await reviewLogbookEntry(entryId, { mentor_status, mentor_remark });
      toast.success('Logbook reviewed', res.message);
      q.refetch();
    } catch (err) {
      toast.error('Review failed', (err as Error).message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-4">
      <Card className="flex flex-wrap items-center justify-between gap-2 p-4">
        <div>
          <h4 className="text-sm font-semibold text-navy">
            {record.policy.logbook_cadence === 'daily' ? 'Daily Work Log' : 'Weekly Progress Diary'}
          </h4>
          <p className="text-support text-text-secondary">
            Submission compliance: <strong className="text-foreground">{data?.logged_entries ?? 0} of {data?.expected_entries ?? 0}</strong> expected entries logged ({data?.approved_entries ?? 0} approved)
          </p>
        </div>
        <Badge variant="info" className="capitalize">Cadence: {record.policy.logbook_cadence}</Badge>
      </Card>

      {!record.is_locked && (
        <Card className="p-4">
          <form onSubmit={submitEntry} className="space-y-3">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
              <Field label="Entry date" required>
                {(a) => <Input {...a} type="date" value={form.entry_date} onChange={(e) => setForm({ ...form, entry_date: e.target.value })} />}
              </Field>
              {record.policy.logbook_cadence === 'weekly' && (
                <Field label="Week #">
                  {(a) => <Input {...a} type="number" min={1} max={104} value={form.week_number} onChange={(e) => setForm({ ...form, week_number: Number(e.target.value) || 1 })} />}
                </Field>
              )}
              <Field label="Hours spent" required>
                {(a) => <Input {...a} type="number" step={0.5} min={0.5} value={form.hours_spent} onChange={(e) => setForm({ ...form, hours_spent: Number(e.target.value) || 1 })} />}
              </Field>
              <Field label="Skills applied">
                {(a) => <Input {...a} value={form.skills_applied} onChange={(e) => setForm({ ...form, skills_applied: e.target.value })} placeholder="e.g. React, PLC, Testing" />}
              </Field>
            </div>
            <Field label="Work summary" required>
              {(a) => <Textarea {...a} rows={2} value={form.summary} onChange={(e) => setForm({ ...form, summary: e.target.value })} placeholder="Describe tasks completed and learnings..." />}
            </Field>
            <div className="flex justify-end">
              <Button type="submit" size="sm" loading={saving}>
                <Plus className="size-3.5" />
                Add log entry
              </Button>
            </div>
          </form>
        </Card>
      )}

      <LogbookTimeline entries={data?.entries ?? []} canReview={!record.is_locked && !!data?.can_review} onReview={review} busy={saving} />
    </div>
  );
}

/** INS-074 Policy-driven Evaluation rubric panel (faculty / industry / panel components read from INS-068). */
export function EvaluationPanel({ record }: { record: InternshipRecordRow }) {
  const qc = useQueryClient();
  const { ready } = useLive();
  const [phase, setPhase] = React.useState<'mid_term' | 'final'>('final');
  const [roleFilter, setRoleFilter] = React.useState<'all' | 'faculty' | 'industry' | 'panel'>('all');
  const [draft, setDraft] = React.useState<Record<string, { marks: number; remarks: string }>>({});
  const [saving, setSaving] = React.useState(false);

  const q = useQuery({
    queryKey: ['live', 'internships', 'evaluation', record.id],
    queryFn: () => fetchEvaluation(record.id),
    enabled: ready,
  });

  const data = q.data;
  const components = data?.components ?? record.policy.evaluation_components;

  React.useEffect(() => {
    if (!data) return;
    const init: Record<string, { marks: number; remarks: string }> = {};
    for (const c of components) {
      const saved = data.scores.find((s) => s.phase === phase && s.component_key === c.key);
      init[c.key] = { marks: saved?.marks_obtained ?? 0, remarks: saved?.remarks ?? '' };
    }
    setDraft(init);
  }, [data, phase, components]);

  if (q.isLoading) return <Skeleton className="h-56 w-full rounded-card" />;

  const visibleComponents = components.filter((c) => roleFilter === 'all' || c.evaluator === roleFilter);
  const liveWeightedTotal = components.reduce((acc, c) => {
    const m = draft[c.key]?.marks ?? 0;
    return acc + (Math.min(100, Math.max(0, m)) / 100) * c.weightage;
  }, 0);

  const submitScores = async (status: 'draft' | 'submitted') => {
    const items = visibleComponents
      .filter((c) => !(data?.scores.find((s) => s.phase === phase && s.component_key === c.key)?.status === 'submitted'))
      .map((c) => ({
        component_key: c.key,
        marks_obtained: draft[c.key]?.marks ?? 0,
        max_marks: 100,
        remarks: draft[c.key]?.remarks ?? '',
      }));

    if (items.length === 0) {
      toast.info('Already submitted', 'All visible components for this phase are locked.');
      return;
    }
    setSaving(true);
    try {
      const res = await saveEvaluation(record.id, { phase, status, items });
      toast.success(status === 'submitted' ? 'Evaluation submitted' : 'Draft saved', res.message);
      q.refetch();
      qc.invalidateQueries({ queryKey: ['live', 'internships'] });
    } catch (err) {
      toast.error('Failed to save evaluation', (err as Error).message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-4">
      <Card className="flex flex-wrap items-center justify-between gap-3 p-4">
        <div className="flex flex-wrap items-center gap-2">
          {data?.allow_midterm_eval && (
            <Select
              aria-label="Evaluation phase"
              className="w-40"
              value={phase}
              onValueChange={(v) => setPhase(v as 'mid_term' | 'final')}
              options={[{ value: 'final', label: 'Final evaluation' }, { value: 'mid_term', label: 'Mid-term evaluation' }]}
            />
          )}
          <Select
            aria-label="Evaluator view"
            className="w-44"
            value={roleFilter}
            onValueChange={(v) => setRoleFilter(v as 'all' | 'faculty' | 'industry' | 'panel')}
            options={[
              { value: 'all', label: 'All evaluators' },
              { value: 'faculty', label: 'Faculty mentor part' },
              { value: 'industry', label: 'Industry mentor part' },
              { value: 'panel', label: 'Panel / Viva part' },
            ]}
          />
        </div>
        <div className="flex items-center gap-3">
          <span className="text-sm text-text-secondary">Weighted total:</span>
          <Badge variant="info" className="text-sm tabular">{liveWeightedTotal.toFixed(1)} / 100</Badge>
        </div>
      </Card>

      <div className="space-y-3">
        {visibleComponents.map((c) => {
          const saved = data?.scores.find((s) => s.phase === phase && s.component_key === c.key);
          const locked = saved?.status === 'submitted' || record.is_locked;
          const m = draft[c.key]?.marks ?? 0;
          const contrib = ((Math.min(100, Math.max(0, m)) / 100) * c.weightage).toFixed(2);
          return (
            <Card key={c.key} className="p-4">
              <div className="flex flex-wrap items-start justify-between gap-2 pb-2">
                <div>
                  <div className="flex items-center gap-2">
                    <h4 className="text-sm font-semibold text-navy">{c.label}</h4>
                    <Badge variant="neutral" className="capitalize">{c.evaluator}</Badge>
                    <Badge variant="info" className="tabular">{c.weightage}% weight</Badge>
                    {locked && <Badge variant="success" className="gap-1"><Lock className="size-3" />Submitted</Badge>}
                  </div>
                  {c.criteria && c.criteria.length > 0 && (
                    <p className="mt-1 text-support text-text-secondary">Rubric criteria: {c.criteria.join(' · ')}</p>
                  )}
                </div>
                <span className="text-sm font-semibold tabular text-primary">+{contrib} pts</span>
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-12">
                <div className="sm:col-span-3">
                  <Field label="Marks (out of 100)">
                    {(a) => (
                      <Input
                        {...a}
                        type="number"
                        min={0}
                        max={100}
                        disabled={locked}
                        value={m}
                        onChange={(e) => setDraft((prev) => ({ ...prev, [c.key]: { ...prev[c.key], marks: Number(e.target.value) || 0, remarks: prev[c.key]?.remarks ?? '' } }))}
                      />
                    )}
                  </Field>
                </div>
                <div className="sm:col-span-9">
                  <Field label="Evaluator remarks">
                    {(a) => (
                      <Input
                        {...a}
                        disabled={locked}
                        value={draft[c.key]?.remarks ?? ''}
                        onChange={(e) => setDraft((prev) => ({ ...prev, [c.key]: { marks: prev[c.key]?.marks ?? 0, remarks: e.target.value } }))}
                        placeholder="Observations and rubric feedback..."
                      />
                    )}
                  </Field>
                </div>
              </div>
            </Card>
          );
        })}
      </div>

      {!record.is_locked && (
        <div className="flex justify-end gap-2">
          <Button type="button" variant="outline" onClick={() => submitScores('draft')} loading={saving}>
            <Save className="size-4" />
            Save draft
          </Button>
          <Button type="button" onClick={() => submitScores('submitted')} loading={saving}>
            <Send className="size-4" />
            Submit & lock section
          </Button>
        </div>
      )}
    </div>
  );
}

/** INS-075 Report & Viva panel (rendered only when active policy requires report & viva). */
export function VivaPanel({ record }: { record: InternshipRecordRow }) {
  const { ready } = useLive();
  const [saving, setSaving] = React.useState(false);
  const q = useQuery({
    queryKey: ['live', 'internships', 'viva', record.id],
    queryFn: () => fetchViva(record.id),
    enabled: ready,
  });

  const [form, setForm] = React.useState({
    report_title: '',
    report_file_name: '',
    checklist_passed: false,
    similarity_score: '',
    originality_notes: '',
    viva_date: '',
    panel_members: '',
    viva_marks: '',
    viva_remarks: '',
  });

  React.useEffect(() => {
    const v = q.data?.viva;
    if (!v) return;
    setForm({
      report_title: v.report_title ?? '',
      report_file_name: v.report_file_name ?? '',
      checklist_passed: v.checklist_passed,
      similarity_score: v.similarity_score !== null ? String(v.similarity_score) : '',
      originality_notes: v.originality_notes ?? '',
      viva_date: v.viva_date ? v.viva_date.slice(0, 16) : '',
      panel_members: v.panel_members ?? '',
      viva_marks: v.viva_marks !== null ? String(v.viva_marks) : '',
      viva_remarks: v.viva_remarks ?? '',
    });
  }, [q.data]);

  if (!record.policy.require_report_viva) {
    return (
      <Card className="p-6 text-center">
        <p className="text-sm font-semibold text-navy">Report & Viva not required by policy</p>
        <p className="mt-1 text-support text-text-secondary">
          {record.type_name} has <strong>Require Final Report & Viva</strong> turned off in INS-068 Policy Config.
        </p>
      </Card>
    );
  }

  if (q.isLoading) return <Skeleton className="h-56 w-full rounded-card" />;

  const staff = !!q.data?.can_manage;

  const submit = async (submitReport: boolean) => {
    setSaving(true);
    try {
      // the server refuses the whole request if a student sends any staff-only field
      const res = await saveViva(record.id, staff
        ? {
            ...form,
            similarity_score: form.similarity_score !== '' ? Number(form.similarity_score) : null,
            viva_marks: form.viva_marks !== '' ? Number(form.viva_marks) : null,
            submit_report: submitReport,
          }
        : { report_title: form.report_title, report_file_name: form.report_file_name, submit_report: submitReport });
      toast.success('Report & Viva saved', res.message);
      q.refetch();
    } catch (err) {
      toast.error('Failed to save', (err as Error).message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
      <Card className="space-y-3 p-4">
        <div className="flex items-center justify-between">
          <h4 className="text-sm font-semibold text-navy">Final Report Submission</h4>
          {q.data?.viva?.report_submitted_at && <Badge variant="success">Submitted</Badge>}
        </div>
        <Field label="Report title">
          {(a) => <Input {...a} value={form.report_title} onChange={(e) => setForm({ ...form, report_title: e.target.value })} placeholder="Internship Project Report" />}
        </Field>
        <Field label="Report PDF filename / URL">
          {(a) => <Input {...a} value={form.report_file_name} onChange={(e) => setForm({ ...form, report_file_name: e.target.value })} placeholder="final_report.pdf" />}
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Similarity %">
            {(a) => <Input {...a} type="number" min={0} max={100} disabled={!staff} value={form.similarity_score} onChange={(e) => setForm({ ...form, similarity_score: e.target.value })} />}
          </Field>
          <div className="flex items-end pb-2">
            <div className="flex items-center gap-2">
              <Checkbox id="rep-chk" disabled={!staff} checked={form.checklist_passed} onCheckedChange={(v) => setForm({ ...form, checklist_passed: v === true })} />
              <OptionLabel id="rep-chk">Format checklist OK</OptionLabel>
            </div>
          </div>
        </div>
        <Field label="Originality / plagiarism notes">
          {(a) => <Textarea {...a} rows={2} disabled={!staff} value={form.originality_notes} onChange={(e) => setForm({ ...form, originality_notes: e.target.value })} />}
        </Field>
        {!record.is_locked && (
          <Button size="sm" onClick={() => submit(true)} loading={saving}>Submit report</Button>
        )}
      </Card>

      <Card className="space-y-3 p-4">
        <div className="flex items-center justify-between">
          <h4 className="text-sm font-semibold text-navy">Viva Schedule & Result</h4>
          <Badge variant={q.data?.viva?.viva_status === 'completed' ? 'success' : 'neutral'} className="capitalize">
            {(q.data?.viva?.viva_status ?? 'not_scheduled').replace('_', ' ')}
          </Badge>
        </div>
        <Field label="Viva date & time">
          {(a) => <Input {...a} type="datetime-local" disabled={!staff} value={form.viva_date} onChange={(e) => setForm({ ...form, viva_date: e.target.value })} />}
        </Field>
        <Field label="Panel members">
          {(a) => <Input {...a} disabled={!staff} value={form.panel_members} onChange={(e) => setForm({ ...form, panel_members: e.target.value })} placeholder="Prof. A, External Examiner B" />}
        </Field>
        <Field label="Viva marks (out of 100)">
          {(a) => <Input {...a} type="number" min={0} max={100} disabled={!staff} value={form.viva_marks} onChange={(e) => setForm({ ...form, viva_marks: e.target.value })} />}
        </Field>
        <Field label="Panel remarks">
          {(a) => <Textarea {...a} rows={2} disabled={!staff} value={form.viva_remarks} onChange={(e) => setForm({ ...form, viva_remarks: e.target.value })} />}
        </Field>
        {!record.is_locked && staff && (
          <Button size="sm" variant="outline" onClick={() => submit(false)} loading={saving}>Save viva schedule / marks</Button>
        )}
      </Card>
    </div>
  );
}

/** INS-076 Completion & Credit panel (mapped from active policy's credit_bearing & credits_awarded rules). */
export function CompletionPanel({ record, onCompleted }: { record: InternshipRecordRow; onCompleted?: () => void }) {
  const qc = useQueryClient();
  const [saving, setSaving] = React.useState(false);
  const [blocking, setBlocking] = React.useState<string[]>([]);

  const finalize = async () => {
    setSaving(true);
    try {
      setBlocking([]);
      const res = await completeInternship(record.id);
      toast.success(res.data.passed ? 'Internship completed' : 'Internship closed', res.message);
      qc.invalidateQueries({ queryKey: ['live', 'internships'] });
      onCompleted?.();
    } catch (err) {
      if (err instanceof LiveError && err.blocking?.length) setBlocking(err.blocking);
      toast.error('Cannot complete yet', (err as Error).message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-4">
      <Card className="p-5">
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-border pb-3">
          <div>
            <h4 className="text-sm font-semibold text-navy">Completion & Credit Summary</h4>
            <p className="text-support text-text-secondary">
              {record.policy.credit_bearing
                ? `Credit-bearing policy: awards ${record.policy.policy_credits} credits upon completion.`
                : 'Non-credit policy: completion certificate only (no academic credits mapped).'}
            </p>
          </div>
          {record.is_locked ? (
            <Badge variant="success" className="gap-1"><CheckCircle2 className="size-3.5" />Completed & Locked</Badge>
          ) : (
            <Badge variant="warning">Pending completion</Badge>
          )}
        </div>

        <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div className="rounded-card border border-border bg-background/60 p-3">
            <p className="text-support text-text-secondary">Consolidated evaluation score</p>
            <p className="mt-1 font-display text-xl font-bold tabular text-navy">{record.total_score ?? '-'} / 100</p>
          </div>
          <div className="rounded-card border border-border bg-background/60 p-3">
            <p className="text-support text-text-secondary">Completion certificate ref</p>
            <p className="mt-1 font-mono text-sm font-semibold text-foreground">{record.certificate_ref ?? 'Issued on completion'}</p>
          </div>
          {record.policy.credit_bearing && (
            <div className="rounded-card border border-border bg-background/60 p-3">
              <p className="text-support text-text-secondary">Credits & Grade</p>
              <p className="mt-1 font-display text-xl font-bold tabular text-primary">
                {record.is_locked ? `${record.credits_awarded ?? 0} cr` : `${record.policy.policy_credits} cr on completion`} {record.grade_awarded ? `(${record.grade_awarded})` : ''}
              </p>
            </div>
          )}
        </div>

        {!record.is_locked && (
          <div className="mt-4 space-y-3 border-t border-border pt-4">
            <p className="text-support text-text-secondary">
              The score comes from the submitted final evaluation, the grade from the score and the credits from the policy. Completion needs the final rubric, approved logbook, verified documents and, where required, the viva.
            </p>
            {blocking.length > 0 && (
              <Alert variant="warning" title="Not ready to complete">
                <ul className="mt-1 list-disc space-y-0.5 pl-5">
                  {blocking.map((b) => <li key={b}>{b}</li>)}
                </ul>
              </Alert>
            )}
            <Button onClick={finalize} loading={saving}>
              <Award className="size-4" />
              Mark complete & lock
            </Button>
          </div>
        )}
      </Card>
    </div>
  );
}
