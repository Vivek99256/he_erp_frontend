'use client';
import * as React from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { CheckCircle2, Download, Eye, FileCheck2, Save, Search, XCircle } from 'lucide-react';
import { MetricCard } from '@/components/cards/cards';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Switch } from '@/components/ui/checkbox';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { LazySection } from '@/components/ui/lazy-section';
import { Select } from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { useLive } from '@/hooks/use-live';
import {
  fetchAdmissionApplications,
  fetchAdmissionDashboard,
  fetchAdmissionDocuments,
  fetchAdmissionFees,
  fetchAdmissionOffers,
  fetchAdmissionReport,
  fetchAdmissionSettings,
  rejectAdmissionDocument,
  runAdmissionAction,
  saveAdmissionSettings,
  verifyAdmissionDocument,
  type AdmissionApplicationRow,
} from '@/services/admission';
import { toast } from '@/stores/toast-store';
import type { CustomProps } from '@/features/engine/types';
import { AdmissionApplicationWorkspace } from './application-workspace';

const STATUS_BADGE = (val?: string | null): 'success' | 'warning' | 'danger' | 'info' | 'neutral' => {
  const s = (val ?? '').toLowerCase();
  if (['submitted', 'eligible', 'selected', 'accepted', 'confirmed', 'verified', 'paid', 'waived'].includes(s)) return 'success';
  if (['rejected', 'declined', 'expired', 'cancelled', 'ineligible'].includes(s)) return 'danger';
  if (['waitlisted', 'on_hold', 'resubmit', 'issued', 'uploaded', 'partial'].includes(s)) return 'warning';
  return 'neutral';
};

/* ── 1. Admission Dashboard ─────────────────────────────────────────────────── */
export function AdmissionDashboardScreen(_props: CustomProps) {
  const { ready, institute_id, syear } = useLive();
  const q = useQuery({
    queryKey: ['live', 'admission-dashboard', institute_id, syear],
    queryFn: fetchAdmissionDashboard,
    enabled: ready,
  });

  const d = q.data as any;
  const counts = d?.counts ?? d?.metrics ?? {};

  if (!ready || q.isLoading) {
    return (
      <div className="space-y-4">
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-24 w-full rounded-card" />)}
        </div>
        <Skeleton className="h-64 w-full rounded-card" />
      </div>
    );
  }

  const cards = Object.entries(counts).slice(0, 8);

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {cards.length > 0 ? (
          cards.map(([key, val]) => (
            <MetricCard
              key={key}
              label={key.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase())}
              value={String(val ?? 0)}
            />
          ))
        ) : (
          <>
            <MetricCard label="Enquiries" value={String(d?.enquiries ?? 0)} />
            <MetricCard label="Submitted" value={String(d?.submitted ?? 0)} />
            <MetricCard label="Selected" value={String(d?.selected ?? 0)} />
            <MetricCard label="Confirmed" value={String(d?.confirmed ?? 0)} />
          </>
        )}
      </div>

      <LazySection minHeight={220}>
        <Card className="p-4">
          <h3 className="mb-3 text-sm font-semibold text-navy">Workflow Stage Summary</h3>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {Object.entries(counts).map(([k, v]) => (
              <div key={k} className="flex items-center justify-between rounded-control border border-border px-3 py-2.5">
                <span className="text-sm font-medium capitalize text-foreground">{k.replace(/_/g, ' ')}</span>
                <Badge variant="info" className="tabular">{String(v ?? 0)}</Badge>
              </div>
            ))}
          </div>
        </Card>
      </LazySection>
    </div>
  );
}

/* ── Shared Applications List (Review / Merit / Confirm / Admitted) ─────────── */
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
          <div className="flex min-w-[240px] flex-1 max-w-md items-center gap-2">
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
              <table className="w-full min-w-[780px] text-left text-sm">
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
                      <td className="px-4 py-2.5"><Badge variant={STATUS_BADGE(r.application_status)} className="capitalize">{r.application_status}</Badge></td>
                      <td className="px-4 py-2.5"><Badge variant={STATUS_BADGE(r.eligibility_status)} className="capitalize">{r.eligibility_status}</Badge></td>
                      <td className="px-4 py-2.5"><Badge variant={STATUS_BADGE(r.selection_status)} className="capitalize">{r.selection_status}</Badge></td>
                      <td className="px-4 py-2.5"><Badge variant={STATUS_BADGE(r.confirmation_status)} className="capitalize">{r.confirmation_status}</Badge></td>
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
                              onClick={() => quickAction(r.id, 'confirm', { override_reason: 'Confirmed from queue' })}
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

/* ── Document Verification Queue ────────────────────────────────────────────── */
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

  const reject = async (id: number) => {
    setBusyId(id);
    try {
      const res = await rejectAdmissionDocument(id, 'Invalid or unclear document', 'resubmit');
      toast.success('Updated', res.message);
      qc.invalidateQueries({ queryKey: ['live', 'admission-docs'] });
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
              <table className="w-full min-w-[680px] text-left text-sm">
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
                      <td className="px-4 py-2.5"><Badge variant={STATUS_BADGE(d.status)} className="capitalize">{d.status}</Badge></td>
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
    </div>
  );
}

/* ── Offer / Seat Allocation ────────────────────────────────────────────────── */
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
              <table className="w-full min-w-[700px] text-left text-sm">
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
                      <td className="px-4 py-2.5 tabular text-text-secondary">{o.expires_at || '-'}</td>
                      <td className="px-4 py-2.5"><Badge variant={STATUS_BADGE(o.status)} className="capitalize">{o.status}</Badge></td>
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

/* ── Admission Fees ─────────────────────────────────────────────────────────── */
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
          <div className="flex min-w-[240px] flex-1 max-w-md gap-2">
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
              <table className="w-full min-w-[680px] text-left text-sm">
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
                      <td className="px-4 py-2.5"><Badge variant={STATUS_BADGE(r.fee?.status)} className="capitalize">{r.fee?.status ?? 'pending'}</Badge></td>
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

/* ── Admission Workflow Reports ─────────────────────────────────────────────── */
export function AdmissionReportsScreen(_props: CustomProps) {
  const { ready, institute_id, syear } = useLive();
  const [type, setType] = React.useState('funnel');

  const q = useQuery({
    queryKey: ['live', 'admission-reports', institute_id, syear, type],
    queryFn: () => fetchAdmissionReport(type),
    enabled: ready,
  });

  const types = q.data?.types ?? { funnel: 'Admission Funnel' };
  const report = q.data?.report;

  const exportCsv = () => {
    if (!report || !report.rows?.length) return;
    const lines = [
      report.headings.map((h) => `"${String(h).replace(/"/g, '""')}"`).join(','),
      ...report.rows.map((r) => r.map((c) => `"${String(c ?? '').replace(/"/g, '""')}"`).join(',')),
    ];
    const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `admission-${type}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-4">
      <Card className="flex flex-wrap items-end justify-between gap-3 p-3.5">
        <div className="w-64">
          <Field label="Report type">
            {(a) => (
              <Select
                id={a.id}
                value={type}
                onValueChange={setType}
                options={Object.entries(types).map(([k, v]) => ({ value: k, label: String(v) }))}
              />
            )}
          </Field>
        </div>
        <Button variant="outline" size="sm" onClick={exportCsv} disabled={!report?.rows?.length}>
          <Download className="size-3.5" />
          Export CSV
        </Button>
      </Card>

      <LazySection minHeight={240}>
        <Card className="overflow-hidden">
          {!ready || q.isLoading ? (
            <div className="space-y-2 p-4">{Array.from({ length: 5 }).map((_, i) => <Skeleton key={i} className="h-10 w-full" />)}</div>
          ) : !report || report.rows.length === 0 ? (
            <p className="p-8 text-center text-sm text-text-secondary">No data available for this report.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[640px] text-left text-sm">
                <thead className="border-b border-border bg-background text-support font-semibold text-text-secondary">
                  <tr>
                    {report.headings.map((h, i) => <th key={i} className="px-4 py-2.5">{h}</th>)}
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {report.rows.map((row, ri) => (
                    <tr key={ri} className="hover:bg-background/60">
                      {row.map((cell, ci) => <td key={ci} className="px-4 py-2.5">{String(cell ?? '-')}</td>)}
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

/* ── Admission Settings ─────────────────────────────────────────────────────── */
export function AdmissionSettingsScreen(_props: CustomProps) {
  const { ready, institute_id } = useLive();
  const q = useQuery({
    queryKey: ['live', 'admission-settings', institute_id],
    queryFn: fetchAdmissionSettings,
    enabled: ready,
  });

  const [draft, setDraft] = React.useState<Record<string, any>>({});
  const [saving, setSaving] = React.useState(false);

  React.useEffect(() => {
    if (q.data?.settings) setDraft(q.data.settings);
  }, [q.data]);

  const save = async () => {
    setSaving(true);
    try {
      const res = await saveAdmissionSettings(draft);
      toast.success('Saved', res.message);
      q.refetch();
    } catch (err) {
      toast.error('Failed to save', (err as Error).message);
    } finally {
      setSaving(false);
    }
  };

  if (!ready || q.isLoading) return <Skeleton className="h-64 w-full rounded-card" />;

  const entries = Object.entries(draft);

  return (
    <div className="space-y-4">
      <Card className="space-y-4 p-4">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-sm font-semibold text-navy">Admission Workflow Policy</h3>
            <p className="text-support text-text-secondary">Configure verification, eligibility, and confirmation rules.</p>
          </div>
          <Button size="sm" onClick={save} loading={saving}>
            <Save className="size-3.5" />
            Save settings
          </Button>
        </div>

        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {entries.map(([key, val]) => {
            const isBool = val === true || val === false || val === '0' || val === '1' || val === 0 || val === 1;
            return (
              <div key={key} className="flex items-center justify-between gap-3 rounded-control border border-border p-3">
                <span className="text-sm font-medium capitalize text-foreground">{key.replace(/_/g, ' ')}</span>
                {isBool ? (
                  <Switch
                    checked={val === true || val === '1' || val === 1}
                    onCheckedChange={(chk) => setDraft((p) => ({ ...p, [key]: chk ? '1' : '0' }))}
                  />
                ) : (
                  <Input
                    className="h-8 w-44"
                    value={String(val ?? '')}
                    onChange={(e) => setDraft((p) => ({ ...p, [key]: e.target.value }))}
                  />
                )}
              </div>
            );
          })}
        </div>
      </Card>
    </div>
  );
}
