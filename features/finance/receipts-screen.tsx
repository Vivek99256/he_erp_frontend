'use client';
import * as React from 'react';
import { useRouter } from 'next/navigation';
import { Ban, Eye, Printer } from 'lucide-react';
import { MetricCard } from '@/components/cards/cards';
import { PageHeader } from '@/components/layout/page-header';
import { EnterpriseDataTable } from '@/components/tables/enterprise-data-table';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Badge } from '@/components/ui/badge';
import { c } from '@/features/engine/dsl';
import { buildColumns, filterOptions, genRows } from '@/features/engine/rows';
import type { CustomProps, Row } from '@/features/engine/types';
import { fmtInt, fmtLakh, MOCK_NOTICE } from '@/lib/mock/gen';
import { toast } from '@/stores/toast-store';
import { CASHIERS, receiptFromRow, receiptNo, type ReceiptData } from './data';
import { ReceiptDialog } from './receipt-sheet';

const PROGRAMS = ['B.Tech Computer Science', 'B.Tech Mechanical', 'B.Tech Electronics', 'MBA', 'M.Tech Civil', 'BBA'];
const MODES = ['Cash', 'Cheque', 'UPI', 'DD', 'POS', 'NACH', 'Online'];

const cols = [
  c.id('no', 'Receipt no'), c.date('date', 'Receipt date', ['2026-07-01', '2026-08-12']), c.person('student', 'Student'),
  c.pick('program', 'Programme', PROGRAMS), c.pick('semester', 'Semester', ['1', '2', '3', '4', '5', '6', '7', '8']), c.money('amount', 'Amount', [5000, 95000]),
  c.pick('mode', 'Payment mode', MODES), c.status('status', 'Status', ['Paid', 'Cancelled'], [9, 1]), c.text('collectedBy', 'Collected by', CASHIERS),
];

/** Receipt register: search, filter, open the print preview of any receipt. */
export function ReceiptsScreen({ label }: CustomProps) {
  const router = useRouter();
  const [preview, setPreview] = React.useState<ReceiptData | null>(null);
  const [segment, setSegment] = React.useState('__all');
  const rows = React.useMemo<Row[]>(() => {
    const raw = genRows(cols, 60, 'finance.fees.receipts').sort((a, b) => String(b.date).localeCompare(String(a.date)));
    return raw.map((r, i) => ({ ...r, no: receiptNo(841 - i) }));
  }, []);
  const shown = segment === '__all' ? rows : rows.filter((r) => r.status === segment);
  const columns = React.useMemo(() => buildColumns(cols), []);
  const paid = rows.filter((r) => r.status === 'Paid');
  const total = paid.reduce((a, r) => a + Number(r.amount), 0);
  const cash = paid.filter((r) => r.mode === 'Cash').reduce((a, r) => a + Number(r.amount), 0);

  return (
    <>
      <div className="no-print"><PageHeader title={label} description="Every receipt issued in the current academic year. Open a receipt to print it." /></div>
      <div className="space-y-4">
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4 no-print">
          <MetricCard label="Collected" value={fmtLakh(total)} hint="Valid receipts" />
          <MetricCard label="Receipts issued" value={fmtInt(rows.length)} />
          <MetricCard label="Cancelled" value={fmtInt(rows.filter((r) => r.status === 'Cancelled').length)} hint="Excluded from totals" />
          <MetricCard label="Cash share" value={`${total ? Math.round((cash / total) * 100) : 0}%`} hint="Of valid collection" />
        </div>
        <Tabs value={segment} onValueChange={setSegment} className="no-print">
          <TabsList aria-label="Filter by status">
            <TabsTrigger value="__all">All <Badge variant="neutral" className="ml-1.5 px-1.5">{rows.length}</Badge></TabsTrigger>
            {['Paid', 'Cancelled'].map((v) => <TabsTrigger key={v} value={v}>{v} <Badge variant="neutral" className="ml-1.5 px-1.5">{rows.filter((r) => r.status === v).length}</Badge></TabsTrigger>)}
          </TabsList>
        </Tabs>
        <EnterpriseDataTable<Row>
          key={segment} columns={columns} data={shown} getRowId={(r) => r.id} selectable exportName="fee-receipts" searchPlaceholder="Search receipt, student or mode"
          filters={cols.filter((x) => x.kind === 'pick').map((x) => ({ id: x.key, label: x.header, type: 'select' as const, options: filterOptions(x, rows) }))}
          bulkActions={[{ label: 'Print selected', icon: <Printer />, onClick: (rs) => toast.success('Print queue ready', `${rs.length} receipts (sample)`) }]}
          rowActions={[
            { label: 'View and print', icon: <Eye />, onClick: (r) => setPreview(receiptFromRow(r)) },
            { label: 'Cancel receipt', icon: <Ban />, destructive: true, onClick: () => router.push('/finance/fees/cancellations') },
          ]} />
      </div>
      <ReceiptDialog receipt={preview} onClose={() => setPreview(null)} />
      <p className="mt-3 text-support text-subtle no-print">{MOCK_NOTICE}</p>
    </>
  );
}
