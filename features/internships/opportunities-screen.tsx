'use client';
import * as React from 'react';
import type { ColumnDef } from '@tanstack/react-table';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { CheckCircle2, Lock, Plus } from 'lucide-react';
import { EnterpriseDataTable } from '@/components/tables/enterprise-data-table';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { Field } from '@/components/ui/field';
import { Input, Textarea } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { useLive } from '@/hooks/use-live';
import { toast } from '@/stores/toast-store';
import {
  createOpportunity,
  fetchInternshipPolicy,
  fetchOpportunities,
  updateOpportunityStatus,
  type InternshipOpportunity,
} from '@/services/internships';
import type { CustomProps } from '@/features/engine/types';

export function InternshipOpportunitiesScreen(_props: CustomProps) {
  const qc = useQueryClient();
  const { ready, institute_id, syear } = useLive();

  const [typeId, setTypeId] = React.useState('');
  const [mode, setMode] = React.useState('');
  const [stipendType, setStipendType] = React.useState('');
  const [statusFilter, setStatusFilter] = React.useState('');
  const [addOpen, setAddOpen] = React.useState(false);
  const [detailRow, setDetailRow] = React.useState<InternshipOpportunity | null>(null);
  const [saving, setSaving] = React.useState(false);

  const policyQuery = useQuery({
    queryKey: ['live', 'internships', 'policy', institute_id],
    queryFn: fetchInternshipPolicy,
    enabled: ready,
  });
  const types = policyQuery.data?.types.filter((t) => t.is_active) ?? [];

  const [form, setForm] = React.useState({
    type_id: '',
    company_name: '',
    role_title: '',
    origin: 'company',
    mode: 'on-site',
    location: '',
    duration_weeks: 8,
    stipend_type: 'paid',
    stipend_amount: 15000,
    openings: 5,
    application_deadline: '',
    description: '',
  });

  React.useEffect(() => {
    if (!form.type_id && types[0]) {
      setForm((f) => ({ ...f, type_id: String(types[0].id), duration_weeks: types[0].min_weeks }));
    }
  }, [types, form.type_id]);

  const oppQuery = useQuery({
    queryKey: ['live', 'internships', 'opportunities', institute_id, syear, typeId, mode, stipendType, statusFilter],
    queryFn: () =>
      fetchOpportunities({
        type_id: typeId || undefined,
        mode: mode || undefined,
        stipend_type: stipendType || undefined,
        status: statusFilter || undefined,
      }),
    enabled: ready,
  });

  const selectedPolicyType = types.find((t) => String(t.id) === form.type_id);

  const create = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.type_id || !form.company_name.trim() || !form.role_title.trim()) {
      toast.warning('Missing fields', 'Select type and enter company and role.');
      return;
    }
    setSaving(true);
    try {
      const res = await createOpportunity({ ...form, type_id: Number(form.type_id) });
      toast.success('Opportunity created', res.message);
      setAddOpen(false);
      qc.invalidateQueries({ queryKey: ['live', 'internships'] });
    } catch (err) {
      toast.error('Failed to save opportunity', (err as Error).message);
    } finally {
      setSaving(false);
    }
  };

  const setStatus = async (row: InternshipOpportunity, next: 'published' | 'closed') => {
    try {
      const res = await updateOpportunityStatus(row.id, next);
      toast.success('Status updated', res.message);
      oppQuery.refetch();
    } catch (err) {
      toast.error('Failed to update status', (err as Error).message);
    }
  };

  const columns: ColumnDef<InternshipOpportunity, unknown>[] = [
    {
      accessorKey: 'role_title',
      header: 'Role & Company',
      cell: ({ row }) => (
        <button type="button" onClick={() => setDetailRow(row.original)} className="text-left hover:underline">
          <p className="font-semibold text-navy">{row.original.role_title}</p>
          <p className="text-support text-text-secondary">{row.original.company_name} · {row.original.location || row.original.mode}</p>
        </button>
      ),
    },
    {
      accessorKey: 'type_name',
      header: 'Type',
      cell: ({ row }) => (
        <div className="flex flex-wrap gap-1">
          <Badge variant="info">{row.original.type_name}</Badge>
          {row.original.credit_bearing && <Badge variant="success">{row.original.credits_awarded} cr</Badge>}
        </div>
      ),
    },
    { accessorKey: 'duration_weeks', header: 'Duration', cell: ({ row }) => <span className="tabular">{row.original.duration_weeks} wks</span> },
    {
      accessorKey: 'stipend_amount',
      header: 'Stipend',
      cell: ({ row }) =>
        row.original.stipend_type === 'paid' && row.original.stipend_amount
          ? <span className="tabular">₹{row.original.stipend_amount.toLocaleString('en-IN')}/mo</span>
          : <span className="text-text-secondary">Unpaid</span>,
    },
    { accessorKey: 'openings', header: 'Openings', cell: ({ row }) => <span className="tabular">{row.original.openings} ({row.original.applicants} applied)</span> },
    {
      accessorKey: 'status',
      header: 'Status',
      cell: ({ row }) => (
        <Badge variant={row.original.status === 'published' ? 'success' : row.original.status === 'closed' ? 'danger' : 'neutral'} className="capitalize">
          {row.original.status}
        </Badge>
      ),
    },
  ];

  return (
    <div className="space-y-4">
      <Card className="p-3.5">
        <div data-density="compact" className="group/form flex flex-wrap items-end gap-2.5">
          <Field label="Internship Type" className="min-w-[9.375rem] flex-1">
            {(a) => (
              <Select
                {...a}
                value={typeId || '__all'}
                onValueChange={(v) => setTypeId(v === '__all' ? '' : v)}
                options={[{ value: '__all', label: 'All types' }, ...types.map((t) => ({ value: String(t.id), label: t.name }))]}
              />
            )}
          </Field>
          <Field label="Mode" className="min-w-[7.5rem] flex-1">
            {(a) => (
              <Select
                {...a}
                value={mode || '__all'}
                onValueChange={(v) => setMode(v === '__all' ? '' : v)}
                options={[{ value: '__all', label: 'All modes' }, { value: 'on-site', label: 'On-site' }, { value: 'hybrid', label: 'Hybrid' }, { value: 'remote', label: 'Remote' }]}
              />
            )}
          </Field>
          <Field label="Stipend" className="min-w-[7.5rem] flex-1">
            {(a) => (
              <Select
                {...a}
                value={stipendType || '__all'}
                onValueChange={(v) => setStipendType(v === '__all' ? '' : v)}
                options={[{ value: '__all', label: 'Paid & Unpaid' }, { value: 'paid', label: 'Paid' }, { value: 'unpaid', label: 'Unpaid' }]}
              />
            )}
          </Field>
          <Field label="Status" className="min-w-[7.5rem] flex-1">
            {(a) => (
              <Select
                {...a}
                value={statusFilter || '__all'}
                onValueChange={(v) => setStatusFilter(v === '__all' ? '' : v)}
                options={[{ value: '__all', label: 'All statuses' }, { value: 'published', label: 'Published' }, { value: 'draft', label: 'Draft' }, { value: 'closed', label: 'Closed' }]}
              />
            )}
          </Field>
          <Button size="sm" onClick={() => setAddOpen(true)}>
            <Plus className="size-3.5" />
            Add opportunity
          </Button>
        </div>
      </Card>

      <EnterpriseDataTable<InternshipOpportunity>
        columns={columns}
        data={oppQuery.data ?? []}
        getRowId={(r) => String(r.id)}
        loading={!ready || oppQuery.isLoading}
        exportName="internship-opportunities"
        searchPlaceholder="Search role, company, location..."
        rowActions={[
          { label: 'View details', onClick: (r) => setDetailRow(r) },
          { label: 'Publish', icon: <CheckCircle2 />, onClick: (r) => setStatus(r, 'published') },
          { label: 'Close', icon: <Lock />, destructive: true, onClick: (r) => setStatus(r, 'closed') },
        ]}
      />

      <Dialog open={addOpen} onOpenChange={setAddOpen}>
        <DialogContent title="Add internship opportunity" description="Duration is validated against the active policy rules for the selected type." size="lg">
          <form onSubmit={create} className="space-y-4">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <Field label="Internship Type" required>
                {(a) => (
                  <Select
                    {...a}
                    value={form.type_id}
                    onValueChange={(v) => {
                      const picked = types.find((t) => String(t.id) === v);
                      setForm({ ...form, type_id: v, duration_weeks: picked ? picked.min_weeks : form.duration_weeks });
                    }}
                    options={types.map((t) => ({ value: String(t.id), label: `${t.name} (${t.min_weeks}-${t.max_weeks}w)` }))}
                  />
                )}
              </Field>
              <Field label="Origin">
                {(a) => (
                  <Select
                    {...a}
                    value={form.origin}
                    onValueChange={(v) => setForm({ ...form, origin: v })}
                    options={[{ value: 'company', label: 'Company-offered' }, { value: 'faculty', label: 'Faculty-sourced' }, { value: 'portal', label: 'Portal import' }]}
                  />
                )}
              </Field>
              <Field label="Company name" required>
                {(a) => <Input {...a} value={form.company_name} onChange={(e) => setForm({ ...form, company_name: e.target.value })} />}
              </Field>
              <Field label="Role title" required>
                {(a) => <Input {...a} value={form.role_title} onChange={(e) => setForm({ ...form, role_title: e.target.value })} />}
              </Field>
              <Field label="Duration (weeks)" helper={selectedPolicyType ? `Allowed: ${selectedPolicyType.min_weeks}–${selectedPolicyType.max_weeks} weeks` : undefined}>
                {(a) => <Input {...a} type="number" min={1} max={104} value={form.duration_weeks} onChange={(e) => setForm({ ...form, duration_weeks: Number(e.target.value) || 1 })} />}
              </Field>
              <Field label="Work mode">
                {(a) => (
                  <Select
                    {...a}
                    value={form.mode}
                    onValueChange={(v) => setForm({ ...form, mode: v })}
                    options={[{ value: 'on-site', label: 'On-site' }, { value: 'hybrid', label: 'Hybrid' }, { value: 'remote', label: 'Remote' }]}
                  />
                )}
              </Field>
              <Field label="Location">
                {(a) => <Input {...a} value={form.location} onChange={(e) => setForm({ ...form, location: e.target.value })} placeholder="City" />}
              </Field>
              <Field label="Openings">
                {(a) => <Input {...a} type="number" min={1} value={form.openings} onChange={(e) => setForm({ ...form, openings: Number(e.target.value) || 1 })} />}
              </Field>
              <Field label="Stipend type">
                {(a) => (
                  <Select
                    {...a}
                    value={form.stipend_type}
                    onValueChange={(v) => setForm({ ...form, stipend_type: v })}
                    options={[{ value: 'paid', label: 'Paid' }, { value: 'unpaid', label: 'Unpaid' }]}
                  />
                )}
              </Field>
              {form.stipend_type === 'paid' && (
                <Field label="Monthly stipend (INR)">
                  {(a) => <Input {...a} type="number" min={0} value={form.stipend_amount} onChange={(e) => setForm({ ...form, stipend_amount: Number(e.target.value) || 0 })} />}
                </Field>
              )}
            </div>
            <Field label="Description">
              {(a) => <Textarea {...a} rows={3} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />}
            </Field>
            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => setAddOpen(false)}>Cancel</Button>
              <Button type="submit" loading={saving}>Publish opportunity</Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={detailRow !== null} onOpenChange={(o) => !o && setDetailRow(null)}>
        <DialogContent title={detailRow?.role_title ?? 'Opportunity'} description={detailRow?.company_name} size="md">
          {detailRow && (
            <div className="space-y-3 text-sm">
              <div className="flex flex-wrap gap-2">
                <Badge variant="info">{detailRow.type_name}</Badge>
                <Badge variant="neutral">{detailRow.duration_weeks} weeks</Badge>
                <Badge variant="neutral">{detailRow.mode}</Badge>
                {detailRow.credit_bearing && <Badge variant="success">{detailRow.credits_awarded} credits</Badge>}
              </div>
              <p className="text-foreground">{detailRow.description || 'No description provided.'}</p>
              <p className="text-support text-text-secondary">
                Location: {detailRow.location || '-'} · Openings: {detailRow.openings} · Applicants: {detailRow.applicants}
              </p>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
