'use client';
import * as React from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { CheckCircle2, Plus, Search, Trash2, XCircle } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import type { CustomProps } from '@/features/engine/types';
import { useLive } from '@/hooks/use-live';
import {
  deleteScholarship,
  fetchScholarships,
  storeScholarship,
  updateScholarship,
  type GovtScholarshipRow,
} from '@/services/fees';
import { toast } from '@/stores/toast-store';

export function LiveGovtScholarshipScreen(_props: CustomProps) {
  const qc = useQueryClient();
  const { ready, institute_id, syear } = useLive();
  const [search, setSearch] = React.useState('');
  const [appliedQ, setAppliedQ] = React.useState('');
  const [statusFilter, setStatusFilter] = React.useState('__all');
  const [open, setOpen] = React.useState(false);

  const [semester, setSemester] = React.useState('COMPUTER');
  const [schType, setSchType] = React.useState('MYSY');
  const [studentName, setStudentName] = React.useState('');
  const [enrollmentNo, setEnrollmentNo] = React.useState('');
  const [amount, setAmount] = React.useState('');
  const [approvalStatus, setApprovalStatus] = React.useState<'Pending' | 'Approved' | 'Rejected'>('Pending');
  const [saving, setSaving] = React.useState(false);

  const q = useQuery({
    queryKey: ['live', 'fees-scholarships', institute_id, syear, appliedQ, statusFilter],
    queryFn: () =>
      fetchScholarships({
        q: appliedQ || undefined,
        approval_status: statusFilter === '__all' ? undefined : statusFilter,
      }),
    enabled: ready,
    staleTime: 15_000,
  });

  const rows = q.data ?? [];

  const create = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await storeScholarship({
        semester,
        scholarship_type: schType,
        student_name: studentName,
        enrollment_no: enrollmentNo,
        amount: Number(amount),
        approval_status: approvalStatus,
      });
      toast.success('Added', res.message);
      setOpen(false);
      setStudentName('');
      setEnrollmentNo('');
      setAmount('');
      qc.invalidateQueries({ queryKey: ['live', 'fees-scholarships'] });
    } catch (err) {
      toast.error('Failed', (err as Error).message);
    } finally {
      setSaving(false);
    }
  };

  const setStatus = async (row: GovtScholarshipRow, next: 'Approved' | 'Rejected') => {
    try {
      const res = await updateScholarship(row.id, { approval_status: next });
      toast.success('Updated', res.message);
      qc.invalidateQueries({ queryKey: ['live', 'fees-scholarships'] });
    } catch (err) {
      toast.error('Failed', (err as Error).message);
    }
  };

  const remove = async (id: number) => {
    try {
      const res = await deleteScholarship(id);
      toast.success('Deleted', res.message);
      qc.invalidateQueries({ queryKey: ['live', 'fees-scholarships'] });
    } catch (err) {
      toast.error('Failed', (err as Error).message);
    }
  };

  return (
    <div className="space-y-4">
      <Card className="flex flex-wrap items-center justify-between gap-3 p-3.5">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            setAppliedQ(search.trim());
          }}
          className="flex flex-wrap items-center gap-2"
        >
          <Input
            className="w-64"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search student, enrolment, MYSY/EWS..."
          />
          <Select
            aria-label="Filter approval status"
            value={statusFilter}
            onValueChange={setStatusFilter}
            triggerClassName="w-40"
            options={[
              { value: '__all', label: 'All Statuses' },
              { value: 'Pending', label: 'Pending' },
              { value: 'Approved', label: 'Approved' },
              { value: 'Rejected', label: 'Rejected' },
            ]}
          />
          <Button type="submit" size="sm">
            <Search className="size-3.5" />
            Search
          </Button>
        </form>
        <Button size="sm" onClick={() => setOpen(true)}>
          <Plus className="size-3.5" />
          Add Scholarship
        </Button>
      </Card>

      <Card className="overflow-hidden">
        {!ready || q.isLoading ? (
          <div className="p-4"><Skeleton className="h-32 w-full" /></div>
        ) : rows.length === 0 ? (
          <p className="p-8 text-center text-sm text-text-secondary">No Govt. Scholarship records found.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[51.25rem] text-left text-sm tabular">
              <thead className="border-b border-border bg-background text-support font-semibold text-text-secondary">
                <tr>
                  <th className="px-4 py-2.5">Enrolment</th>
                  <th className="px-4 py-2.5">Student Name</th>
                  <th className="px-4 py-2.5">Department / Sem</th>
                  <th className="px-4 py-2.5">Scholarship Type</th>
                  <th className="px-4 py-2.5 text-right">Amount</th>
                  <th className="px-4 py-2.5">Approval Status</th>
                  <th className="px-4 py-2.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {rows.map((r) => (
                  <tr key={r.id} className="hover:bg-background/60">
                    <td className="px-4 py-2.5 font-medium text-navy">{r.enrollment_no}</td>
                    <td className="px-4 py-2.5 font-medium">{r.student_name}</td>
                    <td className="px-4 py-2.5 text-text-secondary">{r.semester}</td>
                    <td className="px-4 py-2.5"><Badge variant="info">{r.scholarship_type}</Badge></td>
                    <td className="px-4 py-2.5 text-right font-semibold">₹{Number(r.amount).toLocaleString()}</td>
                    <td className="px-4 py-2.5">
                      <Badge variant={r.approval_status === 'Approved' ? 'success' : r.approval_status === 'Rejected' ? 'danger' : 'warning'}>
                        {r.approval_status}
                      </Badge>
                    </td>
                    <td className="px-4 py-2.5 text-right">
                      <div className="inline-flex items-center gap-1">
                        {r.approval_status !== 'Approved' && (
                          <Button size="sm" variant="outline" onClick={() => setStatus(r, 'Approved')}>
                            <CheckCircle2 className="size-3.5 text-success-fg" />
                            Approve
                          </Button>
                        )}
                        {r.approval_status !== 'Rejected' && (
                          <Button size="sm" variant="ghost" onClick={() => setStatus(r, 'Rejected')}>
                            <XCircle className="size-3.5 text-danger-fg" />
                          </Button>
                        )}
                        <Button size="sm" variant="ghost" aria-label="Delete scholarship" onClick={() => remove(r.id)}>
                          <Trash2 className="size-3.5 text-danger-fg" />
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent title="Add Govt. Scholarship" size="sm">
          <form onSubmit={create} className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <Field label="Department / Sem" required>
                {(a) => <Input {...a} required value={semester} onChange={(e) => setSemester(e.target.value)} placeholder="e.g. CIVIL / COMPUTER" />}
              </Field>
              <Field label="Scholarship Type" required>
                {(a) => (
                  <Select
                    id={a.id}
                    value={schType}
                    onValueChange={setSchType}
                    options={[
                      { value: 'MYSY', label: 'MYSY' },
                      { value: 'EWS', label: 'EWS' },
                      { value: 'SC/ST Post-Matric', label: 'SC/ST Post-Matric' },
                      { value: 'OBC Scholarship', label: 'OBC Scholarship' },
                      { value: 'Minority Scholarship', label: 'Minority Scholarship' },
                    ]}
                  />
                )}
              </Field>
            </div>
            <Field label="Student Name" required>
              {(a) => <Input {...a} required value={studentName} onChange={(e) => setStudentName(e.target.value)} />}
            </Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Enrolment No" required>
                {(a) => <Input {...a} required value={enrollmentNo} onChange={(e) => setEnrollmentNo(e.target.value)} />}
              </Field>
              <Field label="Amount (₹)" required>
                {(a) => <Input {...a} type="number" min={1} required value={amount} onChange={(e) => setAmount(e.target.value)} />}
              </Field>
            </div>
            <Field label="Approval Status">
              {(a) => (
                <Select
                  id={a.id}
                  value={approvalStatus}
                  onValueChange={(v) => setApprovalStatus(v as 'Pending' | 'Approved' | 'Rejected')}
                  options={[
                    { value: 'Pending', label: 'Pending' },
                    { value: 'Approved', label: 'Approved' },
                    { value: 'Rejected', label: 'Rejected' },
                  ]}
                />
              )}
            </Field>
            <div className="flex justify-end gap-2 border-t border-border pt-3">
              <Button type="button" variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
              <Button type="submit" loading={saving}>Save</Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
