'use client';
import * as React from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { CheckCircle2, FileCheck2, XCircle } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { LazySection } from '@/components/ui/lazy-section';
import { Select } from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import type { CustomProps } from '@/features/engine/types';
import { useLive } from '@/hooks/use-live';
import { PromptDialog, type PromptSpec } from '../application-workspace';
import { fetchAdmissionDocuments, rejectAdmissionDocument, verifyAdmissionDocument } from '@/services/admission';
import { toast } from '@/stores/toast-store';
import { ADMISSION_STATUS_BADGE } from '../shared/status-badge';

export function AdmissionDocumentsScreen(_props: CustomProps) {
  const qc = useQueryClient();
  const { ready, institute_id, syear } = useLive();
  const [status, setStatus] = React.useState('all');
  const [busyId, setBusyId] = React.useState<number | null>(null);

  const q = useQuery({
    queryKey: ['live', 'admission-docs', institute_id, syear, status],
    queryFn: () => fetchAdmissionDocuments(status),
    enabled: ready,
  });

  const rows = q.data?.data ?? [];

  const verify = async (id: number) => {
    setBusyId(id);
    try {
      const res = await verifyAdmissionDocument(id);
      toast.success('Verified', res.message);
      qc.invalidateQueries({ queryKey: ['live', 'admission-docs'] });
    } catch (err) {
      toast.error('Failed', (err as Error).message);
    } finally {
      setBusyId(null);
    }
  };

  const [prompt, setPrompt] = React.useState<PromptSpec | null>(null);
  const reject = (id: number) =>
    setPrompt({
      title: 'Reject document',
      description: 'The applicant is told why. Choose whether they may upload a corrected copy.',
      confirmLabel: 'Reject document',
      fields: [
        { key: 'reason', label: 'Reason', required: true, helper: 'At least 3 characters.' },
        { key: 'mode', label: 'Outcome', type: 'select', initial: 'resubmit', options: [{ value: 'resubmit', label: 'Ask for a new copy' }, { value: 'reject', label: 'Reject permanently' }] },
      ],
      submit: async (v) => {
        setBusyId(id);
        try {
          const res = await rejectAdmissionDocument(id, v.reason, v.mode === 'reject' ? 'reject' : 'resubmit');
          toast.success('Updated', res.message);
          qc.invalidateQueries({ queryKey: ['live', 'admission-docs'] });
        } catch (err) {
          toast.error('Failed', (err as Error).message);
        } finally {
          setBusyId(null);
        }
      },
    });

  return (
    <div className="space-y-4">
      <Card className="flex flex-wrap items-center justify-between gap-3 p-3.5">
        <div className="w-56">
          <Select
            aria-label="Filter document status"
            value={status}
            onValueChange={setStatus}
            options={[
              { value: 'all', label: 'All statuses' },
              { value: 'uploaded', label: 'Uploaded (Pending)' },
              { value: 'verified', label: 'Verified' },
              { value: 'resubmit', label: 'Resubmit requested' },
              { value: 'rejected', label: 'Rejected' },
            ]}
          />
        </div>
        <Badge variant="neutral" className="tabular">{rows.length} documents</Badge>
      </Card>

      <LazySection minHeight={240}>
        <Card className="overflow-hidden">
          {!ready || q.isLoading ? (
            <div className="space-y-2 p-4">{Array.from({ length: 5 }).map((_, i) => <Skeleton key={i} className="h-10 w-full" />)}</div>
          ) : rows.length === 0 ? (
            <p className="p-8 text-center text-sm text-text-secondary">No admission documents found.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[42.5rem] text-left text-sm">
                <thead className="border-b border-border bg-background text-support font-semibold text-text-secondary">
                  <tr>
                    <th className="px-4 py-2.5">Enquiry</th>
                    <th className="px-4 py-2.5">Applicant</th>
                    <th className="px-4 py-2.5">Document</th>
                    <th className="px-4 py-2.5">Status</th>
                    <th className="px-4 py-2.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {rows.map((d: any) => (
                    <tr key={d.id} className="hover:bg-background/60">
                      <td className="px-4 py-2.5 tabular font-medium text-navy">{d.enquiry_no || `#${d.enquiry_id}`}</td>
                      <td className="px-4 py-2.5">{`${d.first_name ?? ''} ${d.last_name ?? ''}`.trim()}</td>
                      <td className="px-4 py-2.5"><span className="inline-flex items-center gap-1.5"><FileCheck2 className="size-4 text-primary" />{d.doc_name || d.document_name || `Document #${d.id}`}</span></td>
                      <td className="px-4 py-2.5"><Badge variant={ADMISSION_STATUS_BADGE(d.status)} className="capitalize">{d.status}</Badge></td>
                      <td className="px-4 py-2.5 text-right">
                        <div className="inline-flex gap-1.5">
                          <Button size="sm" variant="outline" disabled={busyId === d.id} onClick={() => verify(d.id)}>
                            <CheckCircle2 className="size-3.5" />
                            Verify
                          </Button>
                          <Button size="sm" variant="ghost" disabled={busyId === d.id} onClick={() => reject(d.id)}>
                            <XCircle className="size-3.5 text-danger-fg" />
                            Resubmit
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
      </LazySection>
      <PromptDialog spec={prompt} onClose={() => setPrompt(null)} />
    </div>
  );
}
