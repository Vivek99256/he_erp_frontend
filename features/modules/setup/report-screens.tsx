'use client';
import * as React from 'react';
import type { ColumnDef } from '@tanstack/react-table';
import { CheckCircle2, Paperclip, Search } from 'lucide-react';
import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { EmptyState, ErrorState } from '@/components/ui/states';
import { EnterpriseDataTable } from '@/components/tables/enterprise-data-table';
import {
  fetchBirthCertificate, fetchChequeReport, fetchOnlineApplications, markEligible, type ChequeReportRow, type OnlineApplication,
} from '@/services/setup-screens';
import { toast } from '@/stores/toast-store';
import { day, inr, Loading } from '@/features/finance/deposit/common';
import { openBase64, useRefresh, useSetupQuery, type Errors } from './common';

// ───────────────────────────── Online admission report ─────────────────────────────

async function openCertificate(id: number) {
  try {
    const d = await fetchBirthCertificate(id);
    openBase64(d.mime, d.content);
  } catch (err) { toast.error('Cannot open the file', (err as Error).message); }
}

const admissionColumns: ColumnDef<OnlineApplication, any>[] = [
  { accessorKey: 'child_name', header: 'Student name', cell: ({ row }) => <span className="font-medium">{row.original.child_name || '-'}</span> },
  { id: 'eligible', header: 'Eligible', accessorFn: (r) => (r.eligible ? 'Yes' : 'No'), cell: ({ row }) => <Badge variant={row.original.eligible ? 'success' : 'neutral'}>{row.original.eligible ? 'Yes' : 'No'}</Badge> },
  { accessorKey: 'token', header: 'Token' },
  { accessorKey: 'admission_std', header: 'Admission standard' },
  { accessorKey: 'date_of_birth', header: 'Date of birth', cell: ({ row }) => day(row.original.date_of_birth) },
  { accessorKey: 'age', header: 'Age' },
  { accessorKey: 'quota', header: 'Quota' },
  { accessorKey: 'mobile', header: 'Mobile' },
  { accessorKey: 'email', header: 'Email' },
  { accessorKey: 'father_name', header: 'Father name' },
  { accessorKey: 'address', header: 'Address' },
  { accessorKey: 'father_aadhaar', header: 'Father Aadhaar' },
  { accessorKey: 'mother_aadhaar', header: 'Mother Aadhaar' },
  { accessorKey: 'sibling_details', header: 'Sibling details' },
  { accessorKey: 'twins', header: 'One child / twins' },
  { id: 'certificate', header: 'Birth certificate', enableSorting: false, accessorFn: (r) => (r.has_birth_certificate ? 'Attached' : ''), cell: ({ row }) => (row.original.has_birth_certificate ? <Button size="sm" variant="ghost" onClick={() => openCertificate(row.original.id)}><Paperclip className="size-3.5" />View</Button> : '-') },
];

export function OnlineAdmissionReportScreen() {
  const refresh = useRefresh();
  const [picked, setPicked] = React.useState<OnlineApplication[]>([]);
  const [busy, setBusy] = React.useState(false);
  const q = useSetupQuery(['online-admissions'], fetchOnlineApplications);
  if (!q.ready || q.isLoading) return <Loading />;
  if (q.error || !q.data) return <ErrorState description={(q.error as Error)?.message ?? 'Could not load'} onRetry={() => q.refetch()} />;
  const confirm = async () => {
    setBusy(true);
    try { toast.success('Updated', (await markEligible(picked.map((r) => r.id))).message); refresh('online-admissions'); } catch (err) { toast.error('Not updated', (err as Error).message); }
    setBusy(false); setPicked([]);
  };
  return (
    <div className="space-y-4">
      {q.data.truncated && <Alert variant="warning" title="Long list">Only the newest 2000 applications are shown.</Alert>}
      <EnterpriseDataTable columns={admissionColumns} data={q.data.data} getRowId={(r) => String(r.id)} exportName="online-admissions" searchPlaceholder="Search applications"
        selectable bulkActions={[{ label: 'Mark eligible', icon: <CheckCircle2 />, onClick: (rows) => {
          const open = rows.filter((r) => !r.eligible);
          if (open.length) setPicked(open); else toast.success('Nothing to change', 'The selected applications are already eligible.');
        } }]}
        emptyTitle="No online applications" emptyDescription="No online admission application has been received for this academic year." />
      <Dialog open={picked.length > 0} onOpenChange={(o) => !o && setPicked([])}>
        <DialogContent title="Mark as eligible?" size="sm">
          <p className="text-sm text-text-secondary">{picked.length} application(s) will be marked eligible for admission.</p>
          <div className="mt-4 flex justify-end gap-2 border-t border-border pt-3">
            <Button variant="outline" onClick={() => setPicked([])}>Cancel</Button>
            <Button loading={busy} onClick={confirm}>Mark eligible</Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}

// ───────────────────────────── Cheque reconciliation report ─────────────────────────────

const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };

export function ChequeReconciliationReportScreen() {
  const [v, setV] = React.useState({ from_date: '', to_date: today(), mode: 'cleared' });
  const [errors, setErrors] = React.useState<Errors>({});
  const [asked, setAsked] = React.useState<typeof v | null>(null);
  const q = useSetupQuery(['cheque-report', asked], () => fetchChequeReport(asked!), !!asked);
  const set = (k: keyof typeof v, x: string) => setV((s) => ({ ...s, [k]: x }));
  const search = (e: React.FormEvent) => {
    e.preventDefault();
    const bad: Errors = {};
    if (!v.from_date) bad.from_date = 'Choose the from date.';
    if (!v.to_date) bad.to_date = 'Choose the to date.';
    else if (v.from_date && v.to_date < v.from_date) bad.to_date = 'The to date cannot be before the from date.';
    setErrors(bad);
    if (!Object.keys(bad).length) setAsked({ ...v });
  };
  const returned = asked?.mode === 'returned';
  const columns: ColumnDef<ChequeReportRow, any>[] = [
    { accessorKey: 'name', header: 'Student', cell: ({ row }) => <span className="font-medium">{row.original.name}</span> },
    { accessorKey: 'enrollment_no', header: 'Enrolment no' },
    { accessorKey: 'standard', header: 'Standard' },
    { accessorKey: 'division', header: 'Division' },
    { accessorKey: 'mobile', header: 'Mobile' },
    { accessorKey: 'receipt_no', header: 'Receipt no' },
    { accessorKey: 'amount', header: 'Amount', cell: ({ row }) => inr(row.original.amount) },
    { accessorKey: 'bank', header: 'Bank' },
    { accessorKey: 'branch', header: 'Branch' },
    { accessorKey: 'cheque_no', header: 'Cheque no' },
    { accessorKey: 'cheque_date', header: 'Cheque date', cell: ({ row }) => day(row.original.cheque_date) },
    { accessorKey: 'status_date', header: returned ? 'Returned on' : 'Cleared on', cell: ({ row }) => (row.original.status_date ? day(row.original.status_date) : row.original.old_screen ? 'Not recorded' : '-') },
    { accessorKey: 'remarks', header: 'Remarks' },
  ];
  const total = q.data?.data.reduce((n, r) => n + r.amount, 0) ?? 0;
  return (
    <div className="space-y-4">
      <Card className="p-4">
        <form onSubmit={search} className="grid items-end gap-3 sm:grid-cols-2 lg:grid-cols-[repeat(3,minmax(0,1fr))_auto]">
          <Field label={v.mode === 'returned' ? 'Returned from' : 'Cheque date from'} required error={errors.from_date}>{(a) => <Input {...a} type="date" max={today()} value={v.from_date} onChange={(e) => set('from_date', e.target.value)} />}</Field>
          <Field label={v.mode === 'returned' ? 'Returned to' : 'Cheque date to'} required error={errors.to_date}>{(a) => <Input {...a} type="date" value={v.to_date} onChange={(e) => set('to_date', e.target.value)} />}</Field>
          <Field label="Cheques" required>{(a) => <Select {...a} value={v.mode} onValueChange={(x) => set('mode', x)} options={[{ value: 'cleared', label: 'Cleared' }, { value: 'returned', label: 'Returned' }]} />}</Field>
          <Button type="submit"><Search className="size-3.5" />Search</Button>
        </form>
      </Card>
      {!asked ? <Card><EmptyState title="Choose a period" description="Pick the dates and whether you want cleared or returned cheques, then press Search." /></Card>
        : q.isLoading ? <Loading />
          : q.error || !q.data ? <ErrorState description={(q.error as Error)?.message ?? 'Could not load'} onRetry={() => q.refetch()} />
            : (
              <>
                {q.data.truncated && <Alert variant="warning" title="Long list">Only the first 2000 cheques are shown. Choose a shorter period.</Alert>}
                <p className="text-sm text-text-secondary">{q.data.data.length} cheque(s), {inr(total)} in total.</p>
                <EnterpriseDataTable key={asked.mode} columns={columns} data={q.data.data} getRowId={(r) => r.id} exportName={`cheques-${asked.mode}`} searchPlaceholder="Search cheques"
                  emptyTitle={`No ${asked.mode} cheques`} emptyDescription="No cheque of this kind falls in the chosen period." />
              </>
            )}
    </div>
  );
}
