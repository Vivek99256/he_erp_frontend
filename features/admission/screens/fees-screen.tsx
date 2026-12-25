'use client';
import * as React from 'react';
import { useQuery } from '@tanstack/react-query';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { LazySection } from '@/components/ui/lazy-section';
import { Skeleton } from '@/components/ui/skeleton';
import type { CustomProps } from '@/features/engine/types';
import { useLive } from '@/hooks/use-live';
import { fetchAdmissionFees } from '@/services/admission';
import { ADMISSION_STATUS_BADGE } from '../shared/status-badge';

export function AdmissionFeesScreen(_props: CustomProps) {
  const { ready, institute_id, syear } = useLive();
  const [qText, setQText] = React.useState('');
  const [applied, setApplied] = React.useState('');

  const q = useQuery({
    queryKey: ['live', 'admission-fees', institute_id, syear, applied],
    queryFn: () => fetchAdmissionFees(applied),
    enabled: ready,
  });

  const rows = q.data?.data ?? [];

  return (
    <div className="space-y-4">
      <Card className="p-3.5">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            setApplied(qText);
          }}
          className="flex flex-wrap items-center justify-between gap-2"
        >
          <div className="flex min-w-[15rem] flex-1 max-w-md gap-2">
            <Input value={qText} onChange={(e) => setQText(e.target.value)} placeholder="Search applicant or enquiry no..." />
            <Button type="submit" size="sm">Search</Button>
          </div>
          <Badge variant="neutral" className="tabular">{rows.length} applicants</Badge>
        </form>
      </Card>

      <LazySection minHeight={240}>
        <Card className="overflow-hidden">
          {!ready || q.isLoading ? (
            <div className="space-y-2 p-4">{Array.from({ length: 5 }).map((_, i) => <Skeleton key={i} className="h-10 w-full" />)}</div>
          ) : rows.length === 0 ? (
            <p className="p-8 text-center text-sm text-text-secondary">No admission fee records found.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[42.5rem] text-left text-sm">
                <thead className="border-b border-border bg-background text-support font-semibold text-text-secondary">
                  <tr>
                    <th className="px-4 py-2.5">Enquiry</th>
                    <th className="px-4 py-2.5">Applicant</th>
                    <th className="px-4 py-2.5">Required</th>
                    <th className="px-4 py-2.5">Paid</th>
                    <th className="px-4 py-2.5">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {rows.map((r: any) => (
                    <tr key={r.id} className="hover:bg-background/60">
                      <td className="px-4 py-2.5 tabular font-medium text-navy">{r.enquiry_no || `#${r.id}`}</td>
                      <td className="px-4 py-2.5">{`${r.first_name ?? ''} ${r.last_name ?? ''}`.trim()}</td>
                      <td className="px-4 py-2.5 tabular">₹{r.fee?.required ?? r.fee?.amount ?? 0}</td>
                      <td className="px-4 py-2.5 tabular">₹{r.fee?.paid ?? 0}</td>
                      <td className="px-4 py-2.5"><Badge variant={ADMISSION_STATUS_BADGE(r.fee?.status)} className="capitalize">{r.fee?.status ?? 'pending'}</Badge></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      </LazySection>
    </div>
  );
}
