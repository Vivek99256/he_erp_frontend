'use client';
import * as React from 'react';
import { Download, Eye, Mail } from 'lucide-react';
import type { ColumnDef } from '@tanstack/react-table';
import { MetricCard } from '@/components/cards/cards';
import { PageHeader } from '@/components/layout/page-header';
import { EnterpriseDataTable } from '@/components/tables/enterprise-data-table';
import { Avatar } from '@/components/ui/avatar';
import { StatusBadge } from '@/components/ui/badge';
import { Field } from '@/components/ui/field';
import { Select } from '@/components/ui/select';
import type { CustomProps } from '@/features/engine/types';
import { fmtLakh, fmtMoney, MOCK_NOTICE } from '@/lib/mock/gen';
import { toast } from '@/stores/toast-store';
import { DEPARTMENTS, PAY_MONTHS, genPayroll, sum, type PayEmployee } from './payroll-data';
import { PayslipDialog } from './payslip-sheet';

type PayRow = PayEmployee & { status: string };

/** Payslip register for a month, with a printable payslip preview. */
export function PayslipsScreen({ label }: CustomProps) {
  const [month, setMonth] = React.useState<string>(PAY_MONTHS[1]);
  const [open, setOpen] = React.useState<PayEmployee | null>(null);
  const rows = React.useMemo<PayRow[]>(() => genPayroll(month, 24).map((e, i) => ({ ...e, status: e.flags.some((x) => x.startsWith('Bank')) ? 'Pending' : i % 11 === 10 ? 'Processing' : 'Paid' })), [month]);

  const columns = React.useMemo<ColumnDef<PayRow, any>[]>(() => [
    { accessorKey: 'name', header: 'Employee', cell: ({ row }) => <div className="flex items-center gap-2.5"><Avatar name={row.original.name} size="sm" /><div className="leading-tight"><p className="font-medium">{row.original.name}</p><p className="text-support text-subtle tabular">{row.original.empId}</p></div></div> },
    { accessorKey: 'designation', header: 'Designation' },
    { accessorKey: 'dept', header: 'Department', filterFn: 'equalsString' },
    { accessorKey: 'group', header: 'Group', filterFn: 'equalsString' },
    { accessorKey: 'gross', header: 'Gross', cell: ({ getValue }) => <span className="tabular">{fmtMoney(getValue<number>())}</span> },
    { accessorKey: 'deductions', header: 'Deductions', cell: ({ getValue }) => <span className="tabular">{fmtMoney(getValue<number>())}</span> },
    { accessorKey: 'net', header: 'Net pay', cell: ({ getValue }) => <span className="tabular font-semibold text-navy">{fmtMoney(getValue<number>())}</span> },
    { accessorKey: 'status', header: 'Status', filterFn: 'equalsString', cell: ({ getValue }) => <StatusBadge status={getValue<string>()} /> },
  ], []);

  return (
    <>
      <div className="no-print"><PageHeader title={label} description="Payslips generated from each approved payroll run. Staff see only their own payslips." /></div>
      <div className="space-y-4">
        <div className="no-print max-w-xs"><Field label="Salary month">{(a) => <Select {...a} value={month} onValueChange={setMonth} options={PAY_MONTHS.map((m) => ({ value: m, label: m }))} />}</Field></div>
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4 no-print">
          <MetricCard label="Payslips" value={String(rows.length)} />
          <MetricCard label="Gross" value={fmtLakh(sum(rows.map((r) => r.gross)))} />
          <MetricCard label="Net paid" value={fmtLakh(sum(rows.filter((r) => r.status === 'Paid').map((r) => r.net)))} />
          <MetricCard label="Pending" value={String(rows.filter((r) => r.status !== 'Paid').length)} hint="Bank details or processing" />
        </div>
        <EnterpriseDataTable<PayRow>
          key={month} columns={columns} data={rows} getRowId={(r) => r.id} selectable exportName={`payslips-${month.toLowerCase().replace(' ', '-')}`} searchPlaceholder="Search employee, ID or department"
          filters={[
            { id: 'dept', label: 'Department', type: 'select', options: DEPARTMENTS.map((d) => ({ value: d, label: d })) },
            { id: 'group', label: 'Group', type: 'select', options: ['Teaching', 'Non-teaching'].map((d) => ({ value: d, label: d })) },
            { id: 'status', label: 'Status', type: 'select', options: ['Paid', 'Processing', 'Pending'].map((d) => ({ value: d, label: d })) },
          ]}
          bulkActions={[{ label: 'Email payslips', icon: <Mail />, onClick: (rs) => toast.success('Payslips queued for email', `${rs.length} employees (sample)`) }, { label: 'Download as ZIP', icon: <Download />, onClick: (rs) => toast.success('ZIP prepared', `${rs.length} payslips (sample)`) }]}
          rowActions={[{ label: 'View payslip', icon: <Eye />, onClick: (r) => setOpen(r) }, { label: 'Email to employee', icon: <Mail />, onClick: (r) => toast.success('Payslip emailed', `${r.name} (sample)`) }]} />
      </div>
      <PayslipDialog emp={open} month={month} onClose={() => setOpen(null)} />
      <p className="mt-3 text-support text-subtle no-print">{MOCK_NOTICE}</p>
    </>
  );
}
