'use client';
import * as React from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Check, CheckCircle2, FileCheck2, Save, UserCheck, XCircle } from 'lucide-react';
import { LifecycleStepper } from '@/components/internships/lifecycle-stepper';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { LazySection } from '@/components/ui/lazy-section';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useLive } from '@/hooks/use-live';
import { toast } from '@/stores/toast-store';
import {
  fetchInternshipRecord,
  fetchInternshipRecords,
  updateInternshipDocument,
  updateInternshipRecord,
  type InternshipRecordRow,
  type LifecycleStage,
} from '@/services/internships';
import { CompletionPanel, EvaluationPanel, LogbookPanel, VivaPanel } from './record-panels';
import type { CustomProps } from '@/features/engine/types';

const NEXT_STAGE: Record<LifecycleStage, LifecycleStage | null> = {
  allocated: 'joined',
  joined: 'ongoing',
  ongoing: 'under_evaluation',
  under_evaluation: 'completed',
  completed: null,
};

export function InternshipRecordHubScreen(_props: CustomProps) {
  const qc = useQueryClient();
  const { ready, institute_id, syear } = useLive();

  const listQuery = useQuery({
    queryKey: ['live', 'internships', 'records', institute_id, syear],
    queryFn: () => fetchInternshipRecords(),
    enabled: ready,
  });
  const records = listQuery.data ?? [];
  const [selectedId, setSelectedId] = React.useState<number | null>(null);

  React.useEffect(() => {
    if (!selectedId && records[0]) setSelectedId(records[0].id);
  }, [records, selectedId]);

  const detailQuery = useQuery({
    queryKey: ['live', 'internships', 'record', selectedId],
    queryFn: () => fetchInternshipRecord(selectedId!),
    enabled: ready && selectedId !== null,
  });

  const rec = detailQuery.data;
  const [mentorOpen, setMentorOpen] = React.useState(false);
  const [mentorForm, setMentorForm] = React.useState({
    faculty_mentor_name: '',
    industry_mentor_name: '',
    industry_mentor_email: '',
    industry_mentor_phone: '',
  });
  const [docFiles, setDocFiles] = React.useState<Record<number, string>>({});
  const [saving, setSaving] = React.useState(false);

  React.useEffect(() => {
    if (!rec) return;
    setMentorForm({
      faculty_mentor_name: rec.faculty_mentor_name ?? '',
      industry_mentor_name: rec.industry_mentor_name ?? '',
      industry_mentor_email: rec.industry_mentor_email ?? '',
      industry_mentor_phone: rec.industry_mentor_phone ?? '',
    });
  }, [rec]);

  const saveMentors = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rec) return;
    setSaving(true);
    try {
      const res = await updateInternshipRecord(rec.id, mentorForm);
      toast.success('Mentors assigned', res.message);
      setMentorOpen(false);
      detailQuery.refetch();
      listQuery.refetch();
    } catch (err) {
      toast.error('Failed to assign mentors', (err as Error).message);
    } finally {
      setSaving(false);
    }
  };

  const advanceStage = async () => {
    if (!rec) return;
    const next = NEXT_STAGE[rec.lifecycle_status];
    if (!next) return;
    setSaving(true);
    try {
      await updateInternshipRecord(rec.id, { lifecycle_status: next });
      toast.success('Status advanced', `Moved to ${next.replace('_', ' ')}`);
      detailQuery.refetch();
      listQuery.refetch();
      qc.invalidateQueries({ queryKey: ['live', 'internships', 'dashboard'] });
    } catch (err) {
      toast.error('Failed to advance status', (err as Error).message);
    } finally {
      setSaving(false);
    }
  };

  const saveDoc = async (docId: number, patch: Record<string, unknown>) => {
    setSaving(true);
    try {
      const res = await updateInternshipDocument(docId, patch);
      toast.success('Document updated', res.message);
      detailQuery.refetch();
    } catch (err) {
      toast.error('Document update failed', (err as Error).message);
    } finally {
      setSaving(false);
    }
  };

  if (!ready || listQuery.isLoading) return <Skeleton className="h-72 w-full rounded-card" />;

  if (records.length === 0) {
    return (
      <Card className="p-8 text-center">
        <p className="text-sm font-semibold text-navy">No internship records yet</p>
        <p className="mt-1 text-support text-text-secondary">Allocate an application in INS-071 to create an Internship Record.</p>
      </Card>
    );
  }

  return (
    <div className="space-y-4">
      {/* Record selector bar */}
      <Card className="flex flex-wrap items-center justify-between gap-3 p-3.5">
        <div className="min-w-[16.25rem] flex-1 max-w-md">
          <Select
            aria-label="Select internship record"
            value={selectedId ? String(selectedId) : ''}
            onValueChange={(v) => setSelectedId(Number(v))}
            options={records.map((r) => ({
              value: String(r.id),
              label: `${r.student_name} — ${r.company_name} (${r.type_name})`,
            }))}
          />
        </div>
        {rec && !rec.is_locked && (
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="outline" size="sm" onClick={() => setMentorOpen(true)}>
              <UserCheck className="size-3.5" />
              Assign mentors
            </Button>
            {NEXT_STAGE[rec.lifecycle_status] && NEXT_STAGE[rec.lifecycle_status] !== 'completed' && (
              <Button size="sm" onClick={advanceStage} loading={saving}>
                <Check className="size-3.5" />
                Advance to {NEXT_STAGE[rec.lifecycle_status]?.replace('_', ' ')}
              </Button>
            )}
          </div>
        )}
      </Card>

      {detailQuery.isLoading || !rec ? (
        <Skeleton className="h-64 w-full rounded-card" />
      ) : (
        <>
          {/* Hub Header + Lifecycle Stepper */}
          <Card className="space-y-3 p-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="font-display text-base font-bold text-navy">{rec.student_name}</h2>
                  <Badge variant="neutral">{rec.enrollment_no || '-'}</Badge>
                  <Badge variant="info">{rec.type_name}</Badge>
                  {rec.policy.credit_bearing && <Badge variant="success">{rec.policy.policy_credits} credits</Badge>}
                </div>
                <p className="mt-1 text-sm text-text-secondary">
                  {rec.role_title} at <strong className="text-foreground">{rec.company_name}</strong> · {rec.duration_weeks} weeks · {rec.mode}
                </p>
              </div>
              {rec.stipend_amount ? (
                <Badge variant="neutral" className="tabular">Stipend: ₹{rec.stipend_amount.toLocaleString('en-IN')}/mo</Badge>
              ) : null}
            </div>
            <LifecycleStepper status={rec.lifecycle_status} />
          </Card>

          {/* Policy-scoped tabs: only enabled modules appear */}
          <Tabs defaultValue="overview" className="space-y-3">
            <TabsList className="flex-wrap">
              <TabsTrigger value="overview">Overview</TabsTrigger>
              <TabsTrigger value="documents">Documents ({rec.documents?.length ?? 0})</TabsTrigger>
              {rec.policy.logbook_cadence !== 'none' && <TabsTrigger value="logbook">Logbook</TabsTrigger>}
              <TabsTrigger value="evaluation">Evaluation</TabsTrigger>
              {rec.policy.require_report_viva && <TabsTrigger value="viva">Report & Viva</TabsTrigger>}
              <TabsTrigger value="completion">Completion & Credit</TabsTrigger>
            </TabsList>

            <TabsContent value="overview">
              <Card className="grid grid-cols-1 gap-4 p-4 sm:grid-cols-2 lg:grid-cols-3">
                <div><p className="text-support text-text-secondary">Internship Type</p><p className="text-sm font-semibold">{rec.type_name}</p></div>
                <div><p className="text-support text-text-secondary">Host Organization</p><p className="text-sm font-semibold">{rec.company_name}</p></div>
                <div><p className="text-support text-text-secondary">Role</p><p className="text-sm font-semibold">{rec.role_title}</p></div>
                <div><p className="text-support text-text-secondary">Faculty Guide</p><p className="text-sm font-semibold">{rec.faculty_mentor_name || 'Unassigned'}</p></div>
                <div><p className="text-support text-text-secondary">Industry Mentor</p><p className="text-sm font-semibold">{rec.industry_mentor_name || 'Unassigned'} {rec.industry_mentor_email ? `(${rec.industry_mentor_email})` : ''}</p></div>
                <div><p className="text-support text-text-secondary">Dates & Duration</p><p className="text-sm font-semibold tabular">{rec.start_date || '-'} to {rec.end_date || '-'} ({rec.duration_weeks} wks)</p></div>
              </Card>
            </TabsContent>

            <TabsContent value="documents">
              <Card className="divide-y divide-border p-4">
                {(rec.documents ?? []).length === 0 ? (
                  <p className="py-6 text-center text-sm text-text-secondary">No documents required by policy for this type.</p>
                ) : (
                  (rec.documents ?? []).map((doc) => (
                    <div key={doc.id} className="flex flex-wrap items-center justify-between gap-3 py-3 first:pt-0 last:pb-0">
                      <div className="space-y-0.5">
                        <div className="flex items-center gap-2">
                          <FileCheck2 className="size-4 text-primary" aria-hidden />
                          <span className="text-sm font-semibold text-navy">{doc.doc_label}</span>
                          <Badge variant={doc.verification_status === 'verified' ? 'success' : doc.verification_status === 'rejected' ? 'danger' : 'warning'} className="capitalize">
                            {doc.verification_status}
                          </Badge>
                        </div>
                        <p className="text-support text-text-secondary">File: {doc.file_name || 'Not uploaded yet'}</p>
                      </div>
                      {!rec.is_locked && (
                        <div className="flex flex-wrap items-center gap-2">
                          <Input
                            className="h-8 w-44"
                            placeholder="filename.pdf"
                            value={docFiles[doc.id] ?? doc.file_name ?? ''}
                            onChange={(e) => setDocFiles((p) => ({ ...p, [doc.id]: e.target.value }))}
                          />
                          <Button size="sm" variant="outline" onClick={() => saveDoc(doc.id, { file_name: docFiles[doc.id] ?? doc.file_name })} disabled={saving}>
                            <Save className="size-3.5" />
                            Upload
                          </Button>
                          <Button size="sm" onClick={() => saveDoc(doc.id, { verification_status: 'verified' })} disabled={saving}>
                            <CheckCircle2 className="size-3.5" />
                            Verify
                          </Button>
                          <Button size="sm" variant="ghost" onClick={() => saveDoc(doc.id, { verification_status: 'rejected' })} disabled={saving}>
                            <XCircle className="size-3.5 text-danger-fg" />
                          </Button>
                        </div>
                      )}
                    </div>
                  ))
                )}
              </Card>
            </TabsContent>

            {rec.policy.logbook_cadence !== 'none' && (
              <TabsContent value="logbook">
                <LazySection minHeight={220}>
                  <LogbookPanel record={rec} />
                </LazySection>
              </TabsContent>
            )}

            <TabsContent value="evaluation">
              <LazySection minHeight={220}>
                <EvaluationPanel record={rec} />
              </LazySection>
            </TabsContent>

            {rec.policy.require_report_viva && (
              <TabsContent value="viva">
                <LazySection minHeight={220}>
                  <VivaPanel record={rec} />
                </LazySection>
              </TabsContent>
            )}

            <TabsContent value="completion">
              <LazySection minHeight={220}>
                <CompletionPanel record={rec} onCompleted={() => { detailQuery.refetch(); listQuery.refetch(); }} />
              </LazySection>
            </TabsContent>
          </Tabs>
        </>
      )}

      <Dialog open={mentorOpen} onOpenChange={setMentorOpen}>
        <DialogContent title="Assign mentors" size="md">
          <form onSubmit={saveMentors} className="space-y-3">
            <Field label="Faculty mentor name">
              {(a) => <Input {...a} value={mentorForm.faculty_mentor_name} onChange={(e) => setMentorForm({ ...mentorForm, faculty_mentor_name: e.target.value })} />}
            </Field>
            <Field label="Industry mentor name">
              {(a) => <Input {...a} value={mentorForm.industry_mentor_name} onChange={(e) => setMentorForm({ ...mentorForm, industry_mentor_name: e.target.value })} />}
            </Field>
            <Field label="Industry mentor email">
              {(a) => <Input {...a} type="email" value={mentorForm.industry_mentor_email} onChange={(e) => setMentorForm({ ...mentorForm, industry_mentor_email: e.target.value })} />}
            </Field>
            <Field label="Industry mentor phone">
              {(a) => <Input {...a} value={mentorForm.industry_mentor_phone} onChange={(e) => setMentorForm({ ...mentorForm, industry_mentor_phone: e.target.value })} />}
            </Field>
            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="outline" onClick={() => setMentorOpen(false)}>Cancel</Button>
              <Button type="submit" loading={saving}>Save mentors</Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
