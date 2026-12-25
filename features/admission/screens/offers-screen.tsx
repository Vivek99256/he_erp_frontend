'use client';
import * as React from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { LazySection } from '@/components/ui/lazy-section';
import { Select } from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import type { CustomProps } from '@/features/engine/types';
import { useLive } from '@/hooks/use-live';
import { fmtDate } from '@/lib/mock/gen';
import { fetchAdmissionOffers, runAdmissionAction } from '@/services/admission';
import { toast } from '@/stores/toast-store';
import { ADMISSION_STATUS_BADGE } from '../shared/status-badge';

export function AdmissionOffersScreen(_props: CustomProps) {
  const qc = useQueryClient();
  const { ready, institute_id, syear } = useLive();
  const [status, setStatus] = React.useState('__all');
  const [busyId, setBusyId] = React.useState<number | null>(null);

  const q = useQuery({
    queryKey: ['live', 'admission-offers', institute_id, syear, status],
    queryFn: () => fetchAdmissionOffers(status === '__all' ? '' : status),
    enabled: ready,
  });

  const rows = q.data?.data ?? [];

  const respond = async (enquiryId: number, offerId: number, decision: 'accept' | 'decline') => {
    setBusyId(offerId);
    try {
      const res = await runAdmissionAction(enquiryId, 'respond_offer', { offer_id: offerId, decision });
      toast.success('Updated', res.message);
      qc.invalidateQueries({ queryKey: ['live', 'admission-offers'] });
    } catch (err) {
      toast.error('Failed', (err as Error).message);
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-4">
      <Card className="flex flex-wrap items-center justify-between gap-3 p-3.5">
        <div className="w-56">
          <Select
            aria-label="Filter offer status"
            value={status}
            onValueChange={setStatus}
            options={[
              { value: '__all', label: 'All offers' },
              { value: 'issued', label: 'Issued' },
              { value: 'accepted', label: 'Accepted' },
              { value: 'declined', label: 'Declined' },
              { value: 'expired', label: 'Expired' },
            ]}
          />
        </div>
        <Badge variant="neutral" className="tabular">{rows.length} offers</Badge>
      </Card>

      <LazySection minHeight={240}>
        <Card className="overflow-hidden">
          {!ready || q.isLoading ? (
            <div className="space-y-2 p-4">{Array.from({ length: 5 }).map((_, i) => <Skeleton key={i} className="h-10 w-full" />)}</div>
          ) : rows.length === 0 ? (
            <p className="p-8 text-center text-sm text-text-secondary">No admission offers found.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[43.75rem] text-left text-sm">
                <thead className="border-b border-border bg-background text-support font-semibold text-text-secondary">
                  <tr>
                    <th className="px-4 py-2.5">Enquiry</th>
                    <th className="px-4 py-2.5">Applicant</th>
                    <th className="px-4 py-2.5">Program / Semester</th>
                    <th className="px-4 py-2.5">Expires</th>
                    <th className="px-4 py-2.5">Status</th>
                    <th className="px-4 py-2.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {rows.map((o: any) => (
                    <tr key={o.id} className="hover:bg-background/60">
                      <td className="px-4 py-2.5 tabular font-medium text-navy">{o.enquiry_no || `#${o.enquiry_id}`}</td>
                      <td className="px-4 py-2.5">{`${o.first_name ?? ''} ${o.last_name ?? ''}`.trim()}</td>
                      <td className="px-4 py-2.5">{o.standard_name || '-'}</td>
                      <td className="px-4 py-2.5 tabular text-text-secondary">{o.expiry_date ? fmtDate(o.expiry_date) : '-'}</td>
                      <td className="px-4 py-2.5"><Badge variant={ADMISSION_STATUS_BADGE(o.status)} className="capitalize">{o.status}</Badge></td>
                      <td className="px-4 py-2.5 text-right">
                        {o.status === 'issued' && (
                          <div className="inline-flex gap-1.5">
                            <Button size="sm" disabled={busyId === o.id} onClick={() => respond(o.enquiry_id, o.id, 'accept')}>Accept</Button>
                            <Button size="sm" variant="outline" disabled={busyId === o.id} onClick={() => respond(o.enquiry_id, o.id, 'decline')}>Decline</Button>
                          </div>
                        )}
                      </td>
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
