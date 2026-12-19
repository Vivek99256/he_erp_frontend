'use client';
import * as React from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Plus } from 'lucide-react';
import { LifecycleStepper } from '@/components/internships/lifecycle-stepper';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { Field } from '@/components/ui/field';
import { Input, Textarea } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { LazySection } from '@/components/ui/lazy-section';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useLive } from '@/hooks/use-live';
import { toast } from '@/stores/toast-store';
import {
  fetchInternshipPolicy,
  fetchInternshipRecord,
  fetchOpportunities,
  fetchStudentHub,
  submitApplication,
} from '@/services/internships';
import { CompletionPanel, LogbookPanel, VivaPanel } from './record-panels';
import type { CustomProps } from '@/features/engine/types';

/** INS-077 Student-facing My Internship hub, scoped by the active policy for their internship type. */
export function MyInternshipScreen(_props: CustomProps) {
  const qc = useQueryClient();
  const { ready, institute_id, syear } = useLive();

  const hubQuery = useQuery({
    queryKey: ['live', 'internships', 'student-hub', institute_id, syear],
    queryFn: () => fetchStudentHub(),
    enabled: ready,
  });
  const hub = hubQuery.data;

  const recQuery = useQuery({
    queryKey: ['live', 'internships', 'record', hub?.active_record_id],
    queryFn: () => fetchInternshipRecord(hub!.active_record_id!),
    enabled: ready && !!hub?.active_record_id,
  });

  const oppsQuery = useQuery({
    queryKey: ['live', 'internships', 'opportunities', institute_id, syear, 'published'],
    queryFn: () => fetchOpportunities({ status: 'published' }),
    enabled: ready && !hub?.active_record_id,
  });

  const policyQuery = useQuery({
    queryKey: ['live', 'internships', 'policy', institute_id],
    queryFn: fetchInternshipPolicy,
    enabled: ready,
  });

  const [selfOpen, setSelfOpen] = React.useState(false);
  const [saving, setSaving] = React.useState(false);
  const [selfForm, setSelfForm] = React.useState({
    type_id: '',
    proposed_company: '',
    proposed_role: '',
    offer_letter_url: '',
    cover_note: '',
  });

  const types = policyQuery.data?.types.filter((t) => t.is_active) ?? [];
  React.useEffect(() => {
    if (!selfForm.type_id && types[0]) setSelfForm((f) => ({ ...f, type_id: String(types[0].id) }));
  }, [types, selfForm.type_id]);

  if (!ready || hubQuery.isLoading) return <Skeleton className="h-64 w-full rounded-card" />;

  const applyToOpp = async (oppId: number, typeId: number) => {
    if (!hub?.student) return;
    setSaving(true);
    try {
      const res = await submitApplication({ student_id: hub.student.id, opportunity_id: oppId, type_id: typeId, is_self_arranged: false });
      toast.success('Applied', res.message);
      qc.invalidateQueries({ queryKey: ['live', 'internships'] });
    } catch (err) {
      toast.error('Application failed', (err as Error).message);
    } finally {
      setSaving(false);
    }
  };

  const submitSelf = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!hub?.student || !selfForm.proposed_company.trim()) return;
    setSaving(true);
    try {
      const res = await submitApplication({
        ...selfForm,
        student_id: hub.student.id,
        type_id: Number(selfForm.type_id),
        is_self_arranged: true,
      });
      toast.success('Proposal submitted', res.message);
      setSelfOpen(false);
      qc.invalidateQueries({ queryKey: ['live', 'internships'] });
    } catch (err) {
      toast.error('Failed to submit', (err as Error).message);
    } finally {
      setSaving(false);
    }
  };

  const rec = recQuery.data;

  return (
    <div className="space-y-4">
      <Card className="flex flex-wrap items-center justify-between gap-3 p-4">
        <div>
          <h2 className="font-display text-base font-bold text-navy">
            {hub?.student ? `${hub.student.name} (${hub.student.enrollment_no ?? ''})` : 'My Internship'}
          </h2>
          <p className="text-support text-text-secondary">Student-facing portal view scoped to your institute&apos;s active internship policy.</p>
        </div>
        <Button size="sm" variant="outline" onClick={() => setSelfOpen(true)}>
          <Plus className="size-3.5" />
          Propose self-arranged internship
        </Button>
      </Card>

      {rec ? (
        <>
          <Card className="space-y-3 p-4">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="text-sm font-semibold text-navy">{rec.role_title} · {rec.company_name}</h3>
                  <Badge variant="info">{rec.type_name}</Badge>
                </div>
                <p className="mt-1 text-support text-text-secondary">
                  {rec.start_date || '-'} to {rec.end_date || '-'} · Guide: {rec.faculty_mentor_name || 'Pending'} · Mentor: {rec.industry_mentor_name || 'Pending'}
                </p>
              </div>
              {rec.policy.credit_bearing && <Badge variant="success">{rec.policy.policy_credits} credits</Badge>}
            </div>
            <LifecycleStepper status={rec.lifecycle_status} />
          </Card>

          <Tabs defaultValue={rec.policy.logbook_cadence !== 'none' ? 'logbook' : 'completion'} className="space-y-3">
            <TabsList className="flex-wrap">
              {rec.policy.logbook_cadence !== 'none' && <TabsTrigger value="logbook">My Logbook</TabsTrigger>}
              {rec.policy.require_report_viva && <TabsTrigger value="viva">Report & Viva</TabsTrigger>}
              <TabsTrigger value="completion">Certificate & Completion</TabsTrigger>
            </TabsList>
            {rec.policy.logbook_cadence !== 'none' && (
              <TabsContent value="logbook">
                <LazySection minHeight={200}><LogbookPanel record={rec} /></LazySection>
              </TabsContent>
            )}
            {rec.policy.require_report_viva && (
              <TabsContent value="viva">
                <LazySection minHeight={200}><VivaPanel record={rec} /></LazySection>
              </TabsContent>
            )}
            <TabsContent value="completion">
              <LazySection minHeight={200}><CompletionPanel record={rec} onCompleted={() => recQuery.refetch()} /></LazySection>
            </TabsContent>
          </Tabs>
        </>
      ) : (
        <LazySection minHeight={200}>
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {(oppsQuery.data ?? []).map((opp) => (
              <Card key={opp.id} className="flex flex-col justify-between gap-3 p-4">
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <h4 className="text-sm font-semibold text-navy">{opp.role_title}</h4>
                    <Badge variant="info">{opp.type_name}</Badge>
                  </div>
                  <p className="text-support text-text-secondary">{opp.company_name} · {opp.duration_weeks} wks · {opp.mode}</p>
                </div>
                <Button size="sm" onClick={() => applyToOpp(opp.id, opp.type_id)} loading={saving}>Apply now</Button>
              </Card>
            ))}
          </div>
        </LazySection>
      )}

      <Dialog open={selfOpen} onOpenChange={setSelfOpen}>
        <DialogContent title="Propose self-arranged internship" size="md">
          <form onSubmit={submitSelf} className="space-y-3">
            <Field label="Internship Type" required>
              {(a) => <Select {...a} value={selfForm.type_id} onValueChange={(v) => setSelfForm({ ...selfForm, type_id: v })} options={types.map((t) => ({ value: String(t.id), label: t.name }))} />}
            </Field>
            <Field label="Company name" required>
              {(a) => <Input {...a} value={selfForm.proposed_company} onChange={(e) => setSelfForm({ ...selfForm, proposed_company: e.target.value })} />}
            </Field>
            <Field label="Role title" required>
              {(a) => <Input {...a} value={selfForm.proposed_role} onChange={(e) => setSelfForm({ ...selfForm, proposed_role: e.target.value })} />}
            </Field>
            <Field label="Offer letter filename / URL">
              {(a) => <Input {...a} value={selfForm.offer_letter_url} onChange={(e) => setSelfForm({ ...selfForm, offer_letter_url: e.target.value })} />}
            </Field>
            <Field label="Note">
              {(a) => <Textarea {...a} rows={2} value={selfForm.cover_note} onChange={(e) => setSelfForm({ ...selfForm, cover_note: e.target.value })} />}
            </Field>
            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => setSelfOpen(false)}>Cancel</Button>
              <Button type="submit" loading={saving}>Submit proposal</Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
