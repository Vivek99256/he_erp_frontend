'use client';
import * as React from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { CheckCircle2, FileCheck2, Send, ShieldCheck, UserCheck, XCircle } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { Skeleton } from '@/components/ui/skeleton';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  fetchAdmissionDetail,
  rejectAdmissionDocument,
  runAdmissionAction,
  verifyAdmissionDocument,
} from '@/services/admission';
import { toast } from '@/stores/toast-store';

export function AdmissionApplicationWorkspace({
  enquiryId,
  onClose,
}: {
  enquiryId: number | null;
  onClose: () => void;
}) {
  const qc = useQueryClient();
  const [busy, setBusy] = React.useState(false);

  const q = useQuery({
    queryKey: ['live', 'admission-detail', enquiryId],
    queryFn: () => fetchAdmissionDetail(enquiryId!),
    enabled: enquiryId !== null,
  });

  const d = q.data;
  const wf = d?.workflow;
  const applicant = d?.applicant?.enquiry ?? d?.applicant;
  const fullName = applicant
    ? `${applicant.first_name ?? ''} ${applicant.last_name ?? ''}`.trim() || `Enquiry #${enquiryId}`
    : `Enquiry #${enquiryId ?? ''}`;

  const doAction = async (action: string, payload: Record<string, unknown> = {}) => {
    if (!enquiryId) return;
    setBusy(true);
    try {
      const res = await runAdmissionAction(enquiryId, action, payload);
      toast.success('Updated', res.message);
      await q.refetch();
      qc.invalidateQueries({ queryKey: ['live', 'admission-apps'] });
      qc.invalidateQueries({ queryKey: ['live', 'admission-dashboard'] });
      qc.invalidateQueries({ queryKey: ['live', 'admission-offers'] });
    } catch (err) {
      toast.error('Action failed', (err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const verifyDoc = async (docId: number) => {
    setBusy(true);
    try {
      const res = await verifyAdmissionDocument(docId);
      toast.success('Verified', res.message);
      await q.refetch();
    } catch (err) {
      toast.error('Verification failed', (err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const rejectDoc = async (docId: number) => {
    setBusy(true);
    try {
      const res = await rejectAdmissionDocument(docId, 'Needs clearer copy', 'resubmit');
      toast.success('Updated', res.message);
      await q.refetch();
    } catch (err) {
      toast.error('Failed', (err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog open={enquiryId !== null} onOpenChange={(o) => !o && onClose()}>
      <DialogContent title={`Application · ${fullName}`} size="lg">
        {q.isLoading || !d ? (
          <div className="space-y-3">
            <Skeleton className="h-16 w-full" />
            <Skeleton className="h-44 w-full" />
          </div>
        ) : (
          <div className="space-y-4">
            <Card className="flex flex-wrap items-center justify-between gap-3 p-3.5">
              <div className="space-y-0.5">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-semibold text-navy">{fullName}</span>
                  <Badge variant="neutral">{applicant?.enquiry_no ?? `#${enquiryId}`}</Badge>
                  {d.standard && <Badge variant="info">{d.standard}</Badge>}
                </div>
                <p className="text-support text-text-secondary">
                  App: {wf?.application_status ?? '-'} · Eligibility: {wf?.eligibility_status ?? '-'} · Selection:{' '}
                  {wf?.selection_status ?? '-'} · Confirmation: {wf?.confirmation_status ?? '-'}
                </p>
              </div>
              {d.student && (
                <Badge variant="success">
                  Student #{d.student.id} ({d.student.enrollment_no})
                </Badge>
              )}
            </Card>

            {/* Step progress */}
            {Array.isArray(d.steps) && (
              <div className="flex flex-wrap gap-1.5">
                {d.steps.map((st: any, idx: number) => (
                  <Badge key={idx} variant={st.done ? 'success' : 'neutral'}>
                    {st.done ? '✓ ' : ''}
                    {st.label}
                  </Badge>
                ))}
              </div>
            )}

            <Tabs defaultValue="overview" className="space-y-3">
              <TabsList className="flex-wrap">
                <TabsTrigger value="overview">Overview & Actions</TabsTrigger>
                <TabsTrigger value="documents">Documents ({d.documents?.length ?? 0})</TabsTrigger>
                <TabsTrigger value="offers">Offers ({d.offers?.length ?? 0})</TabsTrigger>
                <TabsTrigger value="checklist">Checklist & Confirm</TabsTrigger>
              </TabsList>

              <TabsContent value="overview" className="space-y-3">
                <Card className="grid grid-cols-2 gap-3 p-3.5 sm:grid-cols-3">
                  <div>
                    <p className="text-support text-text-secondary">Mobile</p>
                    <p className="text-sm font-medium">{applicant?.mobile || '-'}</p>
                  </div>
                  <div>
                    <p className="text-support text-text-secondary">Email</p>
                    <p className="text-sm font-medium">{applicant?.email || '-'}</p>
                  </div>
                  <div>
                    <p className="text-support text-text-secondary">Fee Status</p>
                    <p className="text-sm font-medium capitalize">{d.fee?.status ?? '-'}</p>
                  </div>
                </Card>

                <div className="flex flex-wrap gap-2">
                  {!d.applicant?.form && (
                    <Button size="sm" variant="outline" disabled={busy} onClick={() => doAction('convert')}>
                      Create Application Form
                    </Button>
                  )}
                  {wf?.application_status !== 'submitted' && (
                    <Button size="sm" disabled={busy} onClick={() => doAction('submit')}>
                      <Send className="size-3.5" />
                      Submit Application
                    </Button>
                  )}
                  <Button size="sm" variant="outline" disabled={busy} onClick={() => doAction('evaluate_eligibility')}>
                    <ShieldCheck className="size-3.5" />
                    Evaluate Eligibility
                  </Button>
                  {wf?.eligibility_status !== 'eligible' && (
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={busy}
                      onClick={() => doAction('override_eligibility', { status: 'eligible', reason: 'Verified manually' })}
                    >
                      Mark Eligible
                    </Button>
                  )}
                  <Button size="sm" variant="outline" disabled={busy} onClick={() => doAction('select')}>
                    Select (Merit)
                  </Button>
                  <Button size="sm" variant="outline" disabled={busy} onClick={() => doAction('waitlist')}>
                    Waitlist
                  </Button>
                </div>
              </TabsContent>

              <TabsContent value="documents">
                <Card className="divide-y divide-border p-3.5">
                  {(d.documents ?? []).length === 0 ? (
                    <p className="py-4 text-center text-sm text-text-secondary">No documents uploaded yet.</p>
                  ) : (
                    (d.documents ?? []).map((doc: any) => (
                      <div key={doc.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5 first:pt-0 last:pb-0">
                        <div className="flex items-center gap-2">
                          <FileCheck2 className="size-4 text-primary" />
                          <span className="text-sm font-medium">{doc.doc_name || doc.document_name || `Doc #${doc.id}`}</span>
                          <Badge
                            variant={doc.status === 'verified' ? 'success' : doc.status === 'rejected' ? 'danger' : 'warning'}
                            className="capitalize"
                          >
                            {doc.status}
                          </Badge>
                        </div>
                        <div className="flex gap-1.5">
                          <Button size="sm" variant="outline" disabled={busy} onClick={() => verifyDoc(doc.id)}>
                            <CheckCircle2 className="size-3.5" />
                            Verify
                          </Button>
                          <Button size="sm" variant="ghost" disabled={busy} onClick={() => rejectDoc(doc.id)}>
                            <XCircle className="size-3.5 text-danger-fg" />
                          </Button>
                        </div>
                      </div>
                    ))
                  )}
                </Card>
              </TabsContent>

              <TabsContent value="offers" className="space-y-3">
                <div className="flex justify-end">
                  <Button
                    size="sm"
                    disabled={busy}
                    onClick={() => doAction('issue_offer', { standard_id: wf?.standard_id })}
                  >
                    Issue Seat Offer
                  </Button>
                </div>
                <Card className="divide-y divide-border p-3.5">
                  {(d.offers ?? []).length === 0 ? (
                    <p className="py-4 text-center text-sm text-text-secondary">No offers issued yet.</p>
                  ) : (
                    (d.offers ?? []).map((of: any) => (
                      <div key={of.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5 first:pt-0 last:pb-0">
                        <div>
                          <p className="text-sm font-medium">Offer #{of.id}</p>
                          <p className="text-support text-text-secondary">
                            Status: <span className="capitalize font-medium">{of.status}</span>
                            {of.expires_at ? ` · Expires ${of.expires_at}` : ''}
                          </p>
                        </div>
                        {of.status === 'issued' && (
                          <div className="flex gap-1.5">
                            <Button
                              size="sm"
                              disabled={busy}
                              onClick={() => doAction('respond_offer', { offer_id: of.id, decision: 'accept' })}
                            >
                              Accept
                            </Button>
                            <Button
                              size="sm"
                              variant="outline"
                              disabled={busy}
                              onClick={() => doAction('respond_offer', { offer_id: of.id, decision: 'decline' })}
                            >
                              Decline
                            </Button>
                          </div>
                        )}
                      </div>
                    ))
                  )}
                </Card>
              </TabsContent>

              <TabsContent value="checklist" className="space-y-3">
                <Card className="divide-y divide-border p-3.5">
                  {(d.checklist ?? []).map((item: any, idx: number) => (
                    <div key={idx} className="flex items-center justify-between py-2 first:pt-0 last:pb-0">
                      <span className="text-sm">{item.label}</span>
                      <Badge variant={item.passed ? 'success' : 'warning'}>{item.passed ? 'Passed' : 'Pending'}</Badge>
                    </div>
                  ))}
                </Card>
                {wf?.confirmation_status !== 'confirmed' && (
                  <div className="flex justify-end gap-2">
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={busy}
                      onClick={() => doAction('set_confirmation_status', { status: 'on_hold', reason: 'Pending check' })}
                    >
                      Put on Hold
                    </Button>
                    <Button
                      size="sm"
                      disabled={busy}
                      onClick={() => doAction('confirm', { override_reason: 'Confirmed via ERP portal' })}
                    >
                      <UserCheck className="size-3.5" />
                      Confirm Admission
                    </Button>
                  </div>
                )}
              </TabsContent>
            </Tabs>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
