'use client';
import * as React from 'react';
import type { ColumnDef } from '@tanstack/react-table';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Check, Plus, XCircle } from 'lucide-react';
import { EnterpriseDataTable } from '@/components/tables/enterprise-data-table';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { Field } from '@/components/ui/field';
import { Input, Textarea } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { useLive } from '@/hooks/use-live';
import { liveGet, type LiveList } from '@/lib/api/live';
import { toast } from '@/stores/toast-store';
import {
  decideApplications,
  fetchApplications,
  fetchInternshipPolicy,
  fetchOpportunities,
  submitApplication,
  type InternshipApplicationRow,
} from '@/services/internships';
import type { CustomProps } from '@/features/engine/types';

export function InternshipApplicationsScreen(_props: CustomProps) {
  const qc = useQueryClient();
  const { ready, institute_id, syear } = useLive();

  const [selfOpen, setSelfOpen] = React.useState(false);
  const [applyOpen, setApplyOpen] = React.useState(false);
  const [saving, setSaving] = React.useState(false);

  const policyQuery = useQuery({ queryKey: ['live', 'internships', 'policy', institute_id], queryFn: fetchInternshipPolicy, enabled: ready });
  const oppsQuery = useQuery({ queryKey: ['live', 'internships', 'opportunities', institute_id, syear], queryFn: () => fetchOpportunities({ status: 'published' }), enabled: ready });
  const appsQuery = useQuery({ queryKey: ['live', 'internships', 'applications', institute_id, syear], queryFn: fetchApplications, enabled: ready });
  const studentsQuery = useQuery({
    queryKey: ['live', 'internships', 'students-pick', institute_id, syear],
    queryFn: () => liveGet<LiveList<{ id: number; name: string; enrollment_no: string | null }>>('students', { institute_id, syear, per_page: 100 }),
    enabled: ready && (selfOpen || applyOpen),
  });

  const types = policyQuery.data?.types.filter((t) => t.is_active) ?? [];
  const opps = oppsQuery.data ?? [];
  const studentOpts = (studentsQuery.data?.data ?? []).map((s) => ({ value: String(s.id), label: `${s.name} (${s.enrollment_no ?? s.id})` }));

  const [selfForm, setSelfForm] = React.useState({
    student_id: '',
    type_id: '',
    proposed_company: '',
    proposed_role: '',
    proposed_start_date: '',
    proposed_end_date: '',
    proposed_location: '',
    proposed_mode: 'on-site',
    offer_letter_url: '',
    cover_note: '',
  });

  const [applyForm, setApplyForm] = React.useState({
    student_id: '',
    opportunity_id: '',
    cover_note: '',
  });

  const submitSelf = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selfForm.student_id || !selfForm.type_id || !selfForm.proposed_company.trim()) {
      toast.warning('Required details', 'Select student, internship type, and company.');
      return;
    }
    setSaving(true);
    try {
      const res = await submitApplication({
        ...selfForm,
        student_id: Number(selfForm.student_id),
        type_id: Number(selfForm.type_id),
        is_self_arranged: true,
      });
      toast.success('Self-arranged proposal submitted', res.message);
      setSelfOpen(false);
      qc.invalidateQueries({ queryKey: ['live', 'internships'] });
    } catch (err) {
      toast.error('Submission failed', (err as Error).message);
    } finally {
      setSaving(false);
    }
  };

  const submitOppApp = async (e: React.FormEvent) => {
    e.preventDefault();
    const opp = opps.find((o) => String(o.id) === applyForm.opportunity_id);
    if (!applyForm.student_id || !opp) {
      toast.warning('Select student & opportunity');
      return;
    }
    setSaving(true);
    try {
      const res = await submitApplication({
        student_id: Number(applyForm.student_id),
        opportunity_id: opp.id,
        type_id: opp.type_id,
        is_self_arranged: false,
        cover_note: applyForm.cover_note,
      });
      toast.success('Application processed', res.message);
      setApplyOpen(false);
      qc.invalidateQueries({ queryKey: ['live', 'internships'] });
    } catch (err) {
      toast.error('Application failed', (err as Error).message);
    } finally {
      setSaving(false);
    }
  };

  const decide = async (ids: number[], status: 'shortlisted' | 'allocated' | 'rejected') => {
    try {
      const res = await decideApplications({ application_ids: ids, status });
      toast.success('Decision saved', res.message);
      qc.invalidateQueries({ queryKey: ['live', 'internships'] });
    } catch (err) {
      toast.error('Decision failed', (err as Error).message);
    }
  };

  const columns: ColumnDef<InternshipApplicationRow, unknown>[] = [
    {
      accessorKey: 'student_name',
      header: 'Student',
      cell: ({ row }) => (
        <div>
          <p className="font-medium text-foreground">{row.original.student_name}</p>
          <p className="text-support text-text-secondary">{row.original.enrollment_no || '-'} · {row.original.standard || '-'}</p>
        </div>
      ),
    },
    {
      accessorKey: 'company_name',
      header: 'Opportunity / Proposal',
      cell: ({ row }) => (
        <div>
          <p className="font-medium text-navy">{row.original.role_title || '-'}</p>
          <p className="text-support text-text-secondary">
            {row.original.company_name || '-'} {row.original.is_self_arranged && <Badge variant="warning" className="ml-1">Self-arranged</Badge>}
          </p>
        </div>
      ),
    },
    { accessorKey: 'type_name', header: 'Type', cell: ({ row }) => <Badge variant="info">{row.original.type_name}</Badge> },
    {
      accessorKey: 'eligibility_passed',
      header: 'Eligibility',
      cell: ({ row }) =>
        row.original.eligibility_passed
          ? <Badge variant="success">Eligible</Badge>
          : <Badge variant="danger" title={row.original.eligibility_reason ?? undefined}>Ineligible</Badge>,
    },
    {
      accessorKey: 'approval_flow',
      header: 'Workflow',
      cell: ({ row }) => <span className="text-support capitalize text-text-secondary">{row.original.approval_flow.replaceAll('_', ' ')}</span>,
    },
    {
      accessorKey: 'status',
      header: 'Status',
      cell: ({ row }) => (
        <Badge
          variant={row.original.status === 'allocated' ? 'success' : row.original.status === 'rejected' ? 'danger' : row.original.status === 'shortlisted' ? 'info' : 'warning'}
          className="capitalize"
        >
          {row.original.status}
        </Badge>
      ),
    },
  ];

  return (
    <div className="space-y-4">
      <Card className="flex flex-wrap items-center justify-between gap-3 p-3.5">
        <div>
          <h3 className="text-sm font-semibold text-navy">Applications & Self-Arranged Proposals</h3>
          <p className="text-support text-text-secondary">Eligibility and approval workflows follow the active policy (INS-068). Allocating creates an Internship Record (INS-072).</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" size="sm" onClick={() => setApplyOpen(true)}>
            <Plus className="size-3.5" />
            Apply student to opportunity
          </Button>
          <Button size="sm" onClick={() => setSelfOpen(true)}>
            <Plus className="size-3.5" />
            Self-arranged proposal
          </Button>
        </div>
      </Card>

      <EnterpriseDataTable<InternshipApplicationRow>
        columns={columns}
        data={appsQuery.data ?? []}
        getRowId={(r) => String(r.id)}
        loading={!ready || appsQuery.isLoading}
        selectable
        exportName="internship-applications"
        searchPlaceholder="Search student, company, status..."
        bulkActions={[
          { label: 'Allocate selected', icon: <Check />, onClick: (rows) => decide(rows.map((r) => r.id), 'allocated') },
          { label: 'Reject selected', icon: <XCircle />, destructive: true, onClick: (rows) => decide(rows.map((r) => r.id), 'rejected') },
        ]}
        rowActions={[
          { label: 'Shortlist', onClick: (r) => decide([r.id], 'shortlisted') },
          { label: 'Allocate & Create Record', icon: <Check />, onClick: (r) => decide([r.id], 'allocated') },
          { label: 'Reject', icon: <XCircle />, destructive: true, onClick: (r) => decide([r.id], 'rejected') },
        ]}
      />

      {/* Apply to Sourced Opportunity Modal */}
      <Dialog open={applyOpen} onOpenChange={setApplyOpen}>
        <DialogContent title="Apply student to opportunity" size="md">
          <form onSubmit={submitOppApp} className="space-y-3">
            <Field label="Student" required>
              {(a) => <Select {...a} value={applyForm.student_id} onValueChange={(v) => setApplyForm({ ...applyForm, student_id: v })} options={studentOpts} />}
            </Field>
            <Field label="Opportunity" required>
              {(a) => <Select {...a} value={applyForm.opportunity_id} onValueChange={(v) => setApplyForm({ ...applyForm, opportunity_id: v })} options={opps.map((o) => ({ value: String(o.id), label: `${o.role_title} — ${o.company_name} (${o.type_name})` }))} />}
            </Field>
            <Field label="Note">
              {(a) => <Textarea {...a} rows={2} value={applyForm.cover_note} onChange={(e) => setApplyForm({ ...applyForm, cover_note: e.target.value })} />}
            </Field>
            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="outline" onClick={() => setApplyOpen(false)}>Cancel</Button>
              <Button type="submit" loading={saving}>Submit</Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* Self-Arranged Proposal Modal */}
      <Dialog open={selfOpen} onOpenChange={setSelfOpen}>
        <DialogContent title="Submit self-arranged internship" description="Routes for coordinator / HOD approval per active policy." size="lg">
          <form onSubmit={submitSelf} className="space-y-3">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <Field label="Student" required>
                {(a) => <Select {...a} value={selfForm.student_id} onValueChange={(v) => setSelfForm({ ...selfForm, student_id: v })} options={studentOpts} />}
              </Field>
              <Field label="Internship Type" required>
                {(a) => <Select {...a} value={selfForm.type_id} onValueChange={(v) => setSelfForm({ ...selfForm, type_id: v })} options={types.map((t) => ({ value: String(t.id), label: t.name }))} />}
              </Field>
              <Field label="Company name" required>
                {(a) => <Input {...a} value={selfForm.proposed_company} onChange={(e) => setSelfForm({ ...selfForm, proposed_company: e.target.value })} />}
              </Field>
              <Field label="Role title" required>
                {(a) => <Input {...a} value={selfForm.proposed_role} onChange={(e) => setSelfForm({ ...selfForm, proposed_role: e.target.value })} />}
              </Field>
              <Field label="Start date">
                {(a) => <Input {...a} type="date" value={selfForm.proposed_start_date} onChange={(e) => setSelfForm({ ...selfForm, proposed_start_date: e.target.value })} />}
              </Field>
              <Field label="End date">
                {(a) => <Input {...a} type="date" value={selfForm.proposed_end_date} onChange={(e) => setSelfForm({ ...selfForm, proposed_end_date: e.target.value })} />}
              </Field>
              <Field label="Offer letter file / URL">
                {(a) => <Input {...a} value={selfForm.offer_letter_url} onChange={(e) => setSelfForm({ ...selfForm, offer_letter_url: e.target.value })} placeholder="https://... or offer_letter.pdf" />}
              </Field>
              <Field label="Work mode">
                {(a) => <Select {...a} value={selfForm.proposed_mode} onValueChange={(v) => setSelfForm({ ...selfForm, proposed_mode: v })} options={[{ value: 'on-site', label: 'On-site' }, { value: 'hybrid', label: 'Hybrid' }, { value: 'remote', label: 'Remote' }]} />}
              </Field>
            </div>
            <Field label="Student note / justification">
              {(a) => <Textarea {...a} rows={2} value={selfForm.cover_note} onChange={(e) => setSelfForm({ ...selfForm, cover_note: e.target.value })} />}
            </Field>
            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => setSelfOpen(false)}>Cancel</Button>
              <Button type="submit" loading={saving}>Submit for approval</Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
