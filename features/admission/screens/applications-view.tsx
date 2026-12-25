'use client';
import * as React from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Eye, Search } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { LazySection } from '@/components/ui/lazy-section';
import { Skeleton } from '@/components/ui/skeleton';
import type { CustomProps } from '@/features/engine/types';
import { useLive } from '@/hooks/use-live';
import { fetchAdmissionApplications, runAdmissionAction, type AdmissionApplicationRow } from '@/services/admission';
import { toast } from '@/stores/toast-store';
import { AdmissionApplicationWorkspace } from '../application-workspace';
import { ADMISSION_STATUS_BADGE } from '../shared/status-badge';

function AdmissionApplicationsView({
  title,
  preset = {},
  mode = 'review',
}: {
  title: string;
  preset?: { application_status?: string; selection_status?: string; confirmation_status?: string };
  mode?: 'review' | 'merit' | 'confirm' | 'admitted';
}) {
  const qc = useQueryClient();
  const { ready, institute_id, syear } = useLive();
  const [search, setSearch] = React.useState('');
  const [appliedQ, setAppliedQ] = React.useState('');
  const [selectedId, setSelectedId] = React.useState<number | null>(null);
  const [busyId, setBusyId] = React.useState<number | null>(null);

  const q = useQuery({
    queryKey: ['live', 'admission-apps', mode, institute_id, syear, appliedQ, preset],
    queryFn: () =>
      fetchAdmissionApplications({
        q: appliedQ || undefined,
        per_page: 50,
        ...preset,
      }),
    enabled: ready,
  });

  const rows: AdmissionApplicationRow[] = q.data?.data ?? [];

  const quickAction = async (id: number, action: string, payload: Record<string, unknown> = {}) => {
    setBusyId(id);
    try {
      const res = await runAdmissionAction(id, action, payload);
      toast.success('Updated', res.message);
      qc.invalidateQueries({ queryKey: ['live', 'admission-apps'] });
      qc.invalidateQueries({ queryKey: ['live', 'admission-dashboard'] });
    } catch (err) {
      toast.error('Failed', (err as Error).message);
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-4">
      <Card className="p-3.5">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            setAppliedQ(search);
          }}
          className="flex flex-wrap items-center justify-between gap-2"
        >
          <div className="flex min-w-[15rem] flex-1 max-w-md items-center gap-2">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-2.5 top-2.5 size-4 text-text-muted" />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={`Search ${title.toLowerCase()} by name, mobile, enquiry no...`}
                className="pl-8"
              />
            </div>
            <Button type="submit" size="sm">Search</Button>
          </div>
          <Badge variant="neutral" className="tabular">{q.data?.meta.total ?? rows.length} records</Badge>
        </form>
      </Card>

      <LazySection minHeight={260}>
        <Card className="overflow-hidden">
          {!ready || q.isLoading ? (
            <div className="space-y-2 p-4">
              {Array.from({ length: 6 }).map((_, i) => <Skeleton key={i} className="h-11 w-full" />)}
            </div>
          ) : rows.length === 0 ? (
            <p className="p-8 text-center text-sm text-text-secondary">No applications found for this stage.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[48.75rem] text-left text-sm">
                <thead className="border-b border-border bg-background text-support font-semibold text-text-secondary">
                  <tr>
                    <th className="px-4 py-2.5">Enquiry No</th>
                    <th className="px-4 py-2.5">Applicant</th>
                    <th className="px-4 py-2.5">Mobile</th>
                    <th className="px-4 py-2.5">Application</th>
                    <th className="px-4 py-2.5">Eligibility</th>
                    <th className="px-4 py-2.5">Selection</th>
                    <th className="px-4 py-2.5">Confirmation</th>
                    <th className="px-4 py-2.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {rows.map((r) => (
                    <tr key={r.id} className="hover:bg-background/60">
                      <td className="px-4 py-2.5 tabular font-medium text-navy">{r.enquiry_no || `#${r.id}`}</td>
                      <td className="px-4 py-2.5 font-medium">{`${r.first_name ?? ''} ${r.last_name ?? ''}`.trim() || '-'}</td>
                      <td className="px-4 py-2.5 tabular text-text-secondary">{r.mobile || '-'}</td>
                      <td className="px-4 py-2.5"><Badge variant={ADMISSION_STATUS_BADGE(r.application_status)} className="capitalize">{r.application_status}</Badge></td>
                      <td className="px-4 py-2.5"><Badge variant={ADMISSION_STATUS_BADGE(r.eligibility_status)} className="capitalize">{r.eligibility_status}</Badge></td>
                      <td className="px-4 py-2.5"><Badge variant={ADMISSION_STATUS_BADGE(r.selection_status)} className="capitalize">{r.selection_status}</Badge></td>
                      <td className="px-4 py-2.5"><Badge variant={ADMISSION_STATUS_BADGE(r.confirmation_status)} className="capitalize">{r.confirmation_status}</Badge></td>
                      <td className="px-4 py-2.5 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          {mode === 'merit' && r.selection_status !== 'selected' && (
                            <Button size="sm" variant="outline" disabled={busyId === r.id} onClick={() => quickAction(r.id, 'select')}>
                              Select
                            </Button>
                          )}
                          {mode === 'confirm' && r.confirmation_status !== 'confirmed' && (
                            <Button
                              size="sm"
                              disabled={busyId === r.id}
                              onClick={() => quickAction(r.id, 'confirm')}
                            >
                              Confirm
                            </Button>
                          )}
                          <Button size="sm" variant="outline" onClick={() => setSelectedId(r.id)}>
                            <Eye className="size-3.5" />
                            Workspace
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

      <AdmissionApplicationWorkspace enquiryId={selectedId} onClose={() => setSelectedId(null)} />
    </div>
  );
}

export const AdmissionReviewScreen = (_p: CustomProps) => <AdmissionApplicationsView title="Application Review" mode="review" />;
export const AdmissionMeritScreen = (_p: CustomProps) => (
  <AdmissionApplicationsView title="Merit / Selection" preset={{ application_status: 'submitted' }} mode="merit" />
);
export const AdmissionConfirmScreen = (_p: CustomProps) => (
  <AdmissionApplicationsView title="Confirmation Checklist" preset={{ application_status: 'submitted' }} mode="confirm" />
);
export const AdmissionAdmittedScreen = (_p: CustomProps) => (
  <AdmissionApplicationsView title="Admitted Students" preset={{ confirmation_status: 'confirmed' }} mode="admitted" />
);
