'use client';
import * as React from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { CreditCard, Search, Users } from 'lucide-react';
import {
  AcademicScopeSelects,
  EMPTY_ACADEMIC_SCOPE,
  type AcademicScopeValue,
} from '@/components/filters/academic-scope-selects';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { LazySection } from '@/components/ui/lazy-section';
import { Select } from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import type { CustomProps } from '@/features/engine/types';
import { useAcademicLookups } from '@/hooks/use-academic-lookups';
import { useLive } from '@/hooks/use-live';
import { fetchFeeStudents, type FeeReceiptPrintData, type FeeStudentRow } from '@/services/fees';
import { fmtCurrency } from '@/lib/utils';
import { useLabels } from '@/hooks/use-labels';
import { LegacyFeeReceiptModal } from '../shared/receipt-modal';
import { CollectDialog } from './collect-dialog';

const STATUS_BADGE = (s: string): 'success' | 'warning' | 'danger' | 'neutral' => {
  if (s === 'Paid') return 'success';
  if (s === 'Partial') return 'warning';
  if (s === 'Pending') return 'danger';
  return 'neutral';
};

export function LiveFeesCollectScreen(_props: CustomProps) {
  const L = useLabels('fees_collect.index'); // words renamed in Language setting
  const qc = useQueryClient();
  const { ready, institute_id, syear } = useLive();
  const { data: lookups } = useAcademicLookups();

  const [scope, setScope] = React.useState<AcademicScopeValue>(EMPTY_ACADEMIC_SCOPE);
  const [status, setStatus] = React.useState('all');
  const [qText, setQText] = React.useState('');
  const [applied, setApplied] = React.useState<{
    standard_id?: number;
    division_id?: number;
    status: string;
    q: string;
    seq: number;
  } | null>(null);

  const [paying, setPaying] = React.useState<FeeStudentRow | null>(null);
  const [lastReceipt, setLastReceipt] = React.useState<FeeReceiptPrintData | null>(null);

  const q = useQuery({
    queryKey: ['live', 'fees-students', institute_id, syear, applied],
    queryFn: () =>
      fetchFeeStudents({
        standard_id: applied!.standard_id,
        division_id: applied!.division_id,
        status: applied!.status,
        q: applied!.q || undefined,
      }),
    enabled: ready && applied !== null,
    staleTime: 20_000,
  });

  const rows = applied ? (q.data ?? []) : [];

  return (
    <div className="space-y-4">
      <Card className="p-4">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            setApplied((p) => ({
              standard_id: Number(scope.standardId) || undefined,
              division_id: Number(scope.divisionId) || undefined,
              status,
              q: qText.trim(),
              seq: (p?.seq ?? 0) + 1,
            }));
          }}
          className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-6"
        >
          <AcademicScopeSelects value={scope} onChange={setScope} lookups={lookups} labels={{ grade: L('searchsection', 'Section'), standard: L('searchstandard', 'Semester'), division: L('searchdivision', 'Division') }} />
          <Field label="Fee Status">
            {(a) => (
              <Select
                id={a.id}
                value={status}
                onValueChange={setStatus}
                options={[
                  { value: 'all', label: 'All Students' },
                  { value: 'pending', label: 'Pending / Partial' },
                  { value: 'paid', label: 'Fully Paid' },
                ]}
              />
            )}
          </Field>
          <Field label="Student / Enrolment">
            {(a) => <Input {...a} value={qText} onChange={(e) => setQText(e.target.value)} placeholder="Name or GR no..." />}
          </Field>
          <div className="flex items-end">
            <Button type="submit" size="sm">
              <Search className="size-3.5" />
              Search
            </Button>
          </div>
        </form>
      </Card>

      {!applied ? (
        <Card className="p-8 text-center text-sm text-text-secondary">
          <Users className="mx-auto mb-2 size-7 text-text-muted" />
          Select filters or enter student name/enrolment and click <strong>Search</strong> to collect fees.
        </Card>
      ) : (
        <LazySection minHeight={240}>
          <Card className="overflow-hidden">
            {q.isLoading ? (
              <div className="space-y-2 p-4">{Array.from({ length: 6 }).map((_, i) => <Skeleton key={i} className="h-10 w-full" />)}</div>
            ) : rows.length === 0 ? (
              <p className="p-8 text-center text-sm text-text-secondary">No students match your filter.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[51.25rem] text-left text-sm tabular">
                  <thead className="border-b border-border bg-background text-support font-semibold text-text-secondary">
                    <tr>
                      <th className="px-4 py-2.5">Enrolment</th>
                      <th className="px-4 py-2.5">{L('studentname', 'Student')}</th>
                      <th className="px-4 py-2.5">{L('std/div', 'Class')}</th>
                      <th className="px-4 py-2.5 text-right">Billed</th>
                      <th className="px-4 py-2.5 text-right">Paid</th>
                      <th className="px-4 py-2.5 text-right">Waived</th>
                      <th className="px-4 py-2.5 text-right">Balance</th>
                      <th className="px-4 py-2.5">Status</th>
                      <th className="px-4 py-2.5 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {rows.map((r) => (
                      <tr key={`${r.id}-${r.standard_id}`} className="hover:bg-background/60">
                        <td className="px-4 py-2.5 font-medium text-navy">{r.enrollment_no || `#${r.id}`}</td>
                        <td className="px-4 py-2.5 font-medium">{r.name}</td>
                        <td className="px-4 py-2.5 text-text-secondary">{r.standard_name || '-'} {r.division_name ? `(${r.division_name})` : ''}</td>
                        <td className="px-4 py-2.5 text-right">{fmtCurrency(r.billed)}</td>
                        <td className="px-4 py-2.5 text-right text-success-fg">{fmtCurrency(r.paid)}</td>
                        <td className="px-4 py-2.5 text-right">{fmtCurrency(r.waived)}</td>
                        <td className="px-4 py-2.5 text-right font-semibold">{fmtCurrency(r.balance)}</td>
                        <td className="px-4 py-2.5"><Badge variant={STATUS_BADGE(r.status)}>{r.status}</Badge></td>
                        <td className="px-4 py-2.5 text-right">
                          <Button size="sm" onClick={() => setPaying(r)}>
                            <CreditCard className="size-3.5" />
                            Collect
                          </Button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Card>
        </LazySection>
      )}

      <CollectDialog
        student={paying}
        onClose={() => setPaying(null)}
        onDone={(receipt) => {
          setLastReceipt(receipt);
          setPaying(null);
          qc.invalidateQueries({ queryKey: ['live', 'fees-students'] });
          qc.invalidateQueries({ queryKey: ['live', 'fees-receipts'] });
        }}
      />

      <LegacyFeeReceiptModal receipt={lastReceipt} onClose={() => setLastReceipt(null)} />
    </div>
  );
}
