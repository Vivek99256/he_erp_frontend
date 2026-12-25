'use client';
import * as React from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { CheckCircle2, FileCheck2, Send, ShieldCheck, UserCheck, XCircle } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  fetchAdmissionDetail,
  rejectAdmissionDocument,
  runAdmissionAction,
  verifyAdmissionDocument,
} from '@/services/admission';
import { toast } from '@/stores/toast-store';

interface PromptField { key: string; label: string; type?: 'text' | 'date' | 'select'; required?: boolean; options?: { value: string; label: string }[]; initial?: string; helper?: string }
export interface PromptSpec { title: string; description?: string; confirmLabel: string; fields: PromptField[]; submit: (values: Record<string, string>) => Promise<void> }

/** Asks the officer for the facts an audited action needs (reason, remarks, deadline) instead of sending a canned value. */
export function PromptDialog({ spec, onClose }: { spec: PromptSpec | null; onClose: () => void }) {
  const [values, setValues] = React.useState<Record<string, string>>({});
  const [saving, setSaving] = React.useState(false);
  React.useEffect(() => {
    setValues(Object.fromEntries((spec?.fields ?? []).map((f) => [f.key, f.initial ?? ''])));
  }, [spec]);
  const missing = (spec?.fields ?? []).some((f) => f.required && !(values[f.key] ?? '').trim());
  const go = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!spec || missing) return;
    setSaving(true);
    try {
      await spec.submit(values);
      onClose();
    } finally {
      setSaving(false);
    }
  };
  return (
    <Dialog open={spec !== null} onOpenChange={(o) => !o && onClose()}>
      <DialogContent title={spec?.title ?? ''} description={spec?.description} size="md">
        <form onSubmit={go} className="space-y-3">
          {(spec?.fields ?? []).map((f) => (
            <Field key={f.key} label={f.label} required={f.required} helper={f.helper}>
              {(a) =>
                f.type === 'select' ? (
                  <Select {...a} value={values[f.key] ?? ''} onValueChange={(v) => setValues((p) => ({ ...p, [f.key]: v }))} options={f.options ?? []} />
                ) : (
                  <Input {...a} type={f.type === 'date' ? 'date' : 'text'} value={values[f.key] ?? ''} onChange={(e) => setValues((p) => ({ ...p, [f.key]: e.target.value }))} />
                )
              }
            </Field>
          ))}
          <div className="flex justify-end gap-2 pt-1">
            <Button type="button" variant="outline" onClick={onClose}>Cancel</Button>
            <Button type="submit" disabled={missing} loading={saving}>{spec?.confirmLabel}</Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function AdmissionApplicationWorkspace({
  enquiryId,
  onClose,
}: {
  enquiryId: number | null;
  onClose: () => void;
}) {
  const qc = useQueryClient();
  const [busy, setBusy] = React.useState(false);
  const [prompt, setPrompt] = React.useState<PromptSpec | null>(null);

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

  /** Open a prompt; on submit run the action with the typed values. */
  const ask = (spec: Omit<PromptSpec, 'submit'> & { action: string; extra?: Record<string, unknown> }) =>
    setPrompt({
      title: spec.title,
      description: spec.description,
      confirmLabel: spec.confirmLabel,
      fields: spec.fields,
      submit: (values) => doAction(spec.action, { ...(spec.extra ?? {}), ...values }),
    });

  const can: Record<string, boolean> = d?.can ?? {};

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

  const rejectDoc = (docId: number) =>
    setPrompt({
      title: 'Reject document',
      description: 'The applicant is told why. Choose whether they may upload a corrected copy.',
      confirmLabel: 'Reject document',
      fields: [
        { key: 'reason', label: 'Reason', required: true, helper: 'At least 3 characters.' },
        { key: 'mode', label: 'Outcome', type: 'select', initial: 'resubmit', options: [{ value: 'resubmit', label: 'Ask for a new copy' }, { value: 'reject', label: 'Reject permanently' }] },
      ],
      submit: async (v) => {
        setBusy(true);
        try {
          const res = await rejectAdmissionDocument(docId, v.reason, v.mode === 'reject' ? 'reject' : 'resubmit');
          toast.success('Updated', res.message);
          await q.refetch();
        } catch (err) {
          toast.error('Failed', (err as Error).message);
        } finally {
          setBusy(false);
        }
      },
    });

  return (
    <>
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
                  {can.manage && !d.applicant?.form && (
                    <Button size="sm" variant="outline" disabled={busy} onClick={() => doAction('convert')}>
                      Create Application Form
                    </Button>
                  )}
                  {can.manage && wf?.application_status !== 'submitted' && (
                    <Button size="sm" disabled={busy} onClick={() => doAction('submit')}>
                      <Send className="size-3.5" />
                      Submit Application
                    </Button>
                  )}
                  {can.manage && wf?.application_status === 'submitted' && wf?.confirmation_status !== 'confirmed' && (
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={busy}
                      onClick={() => ask({ action: 'reopen', title: 'Reopen application', description: 'The applicant can correct the form again.', confirmLabel: 'Reopen', fields: [{ key: 'reason', label: 'Reason', required: true }] })}
                    >
                      Reopen
                    </Button>
                  )}
                  {can.manage && (
                    <Button size="sm" variant="outline" disabled={busy} onClick={() => doAction('evaluate_eligibility')}>
                      <ShieldCheck className="size-3.5" />
                      Evaluate Eligibility
                    </Button>
                  )}
                  {can.override && wf?.eligibility_status !== 'eligible' && (
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={busy}
                      onClick={() => ask({ action: 'override_eligibility', title: 'Manual eligibility decision', description: 'This overrides the rules and is recorded in the audit trail.', confirmLabel: 'Record decision', fields: [{ key: 'status', label: 'Decision', type: 'select', initial: 'eligible', options: [{ value: 'eligible', label: 'Eligible' }, { value: 'needs_review', label: 'Needs review' }, { value: 'ineligible', label: 'Ineligible' }] }, { key: 'reason', label: 'Reason', required: true, helper: 'At least 5 characters.' }] })}
                    >
                      Override eligibility
                    </Button>
                  )}
                  {can.decide && (
                    <>
                      <Button size="sm" variant="outline" disabled={busy} onClick={() => ask({ action: 'select', title: 'Select applicant', confirmLabel: 'Select', fields: [{ key: 'remarks', label: 'Remarks (optional)' }] })}>
                        Select (Merit)
                      </Button>
                      <Button size="sm" variant="outline" disabled={busy} onClick={() => ask({ action: 'waitlist', title: 'Waitlist applicant', confirmLabel: 'Waitlist', fields: [{ key: 'remarks', label: 'Remarks', required: true }] })}>
                        Waitlist
                      </Button>
                      <Button size="sm" variant="ghost" disabled={busy} onClick={() => ask({ action: 'reject', title: 'Reject applicant', description: 'Withdraw any live offer first.', confirmLabel: 'Reject', fields: [{ key: 'remarks', label: 'Remarks', required: true }] })}>
                        <XCircle className="size-3.5 text-danger-fg" />
                        Reject
                      </Button>
                    </>
                  )}
                  {!can.manage && !can.decide && !can.override && <p className="text-support text-text-secondary">You can view this application but not change it.</p>}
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
                        <div className={can.documents ? 'flex gap-1.5' : 'hidden'}>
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
                {can.offer && (
                  <div className="flex justify-end">
                    <Button
                      size="sm"
                      disabled={busy}
                      onClick={() => ask({ action: 'issue_offer', extra: { standard_id: wf?.standard_id }, title: 'Issue seat offer', description: 'The applicant must respond by this date or the offer expires.', confirmLabel: 'Issue offer', fields: [{ key: 'expiry_date', label: 'Respond by', type: 'date', required: true }, { key: 'notes', label: 'Notes (optional)' }] })}
                    >
                      Issue Seat Offer
                    </Button>
                  </div>
                )}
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
                            {of.expiry_date ? ` · Respond by ${of.expiry_date}` : ''}
                          </p>
                        </div>
                        {can.offer && (of.status === 'issued' || of.status === 'accepted') && (
                          <div className="flex gap-1.5">
                            {of.status === 'issued' && (
                              <>
                                <Button size="sm" disabled={busy} onClick={() => doAction('respond_offer', { offer_id: of.id, decision: 'accept' })}>
                                  Accept
                                </Button>
                                <Button size="sm" variant="outline" disabled={busy} onClick={() => doAction('respond_offer', { offer_id: of.id, decision: 'decline' })}>
                                  Decline
                                </Button>
                              </>
                            )}
                            <Button
                              size="sm"
                              variant="ghost"
                              disabled={busy}
                              onClick={() => ask({ action: 'withdraw_offer', extra: { offer_id: of.id }, title: 'Withdraw offer', confirmLabel: 'Withdraw', fields: [{ key: 'reason', label: 'Reason', required: true }] })}
                            >
                              Withdraw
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
                  {(d.checklist?.items ?? []).map((item: any) => (
                    <div key={item.key} className="flex items-center justify-between gap-3 py-2 first:pt-0 last:pb-0">
                      <div>
                        <span className="text-sm">{item.label}</span>
                        {item.detail && !item.ok ? <p className="text-support text-text-secondary">{item.detail}</p> : null}
                      </div>
                      <Badge variant={item.ok ? 'success' : item.required ? 'warning' : 'neutral'}>{item.ok ? 'Passed' : item.required ? 'Blocking' : 'Not required'}</Badge>
                    </div>
                  ))}
                </Card>
                {can.confirm && wf?.confirmation_status !== 'confirmed' && (
                  <div className="flex justify-end gap-2">
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={busy}
                      onClick={() => ask({ action: 'set_confirmation_status', title: 'Change admission status', confirmLabel: 'Update', fields: [{ key: 'status', label: 'Status', type: 'select', initial: 'on_hold', options: [{ value: 'on_hold', label: 'On hold' }, { value: 'cancelled', label: 'Cancelled' }, { value: 'pending', label: 'Pending' }] }, { key: 'reason', label: 'Reason', required: true }] })}
                    >
                      Hold or cancel
                    </Button>
                    {d.checklist?.can_confirm ? (
                      <Button size="sm" disabled={busy} onClick={() => doAction('confirm')}>
                        <UserCheck className="size-3.5" />
                        Confirm Admission
                      </Button>
                    ) : can.override && d.checklist?.can_override ? (
                      <Button
                        size="sm"
                        disabled={busy}
                        onClick={() => ask({ action: 'confirm', title: 'Confirm past blocking checks', description: 'Some checks are not met. The reason is recorded in the audit trail.', confirmLabel: 'Confirm admission', fields: [{ key: 'override_reason', label: 'Reason for overriding', required: true }] })}
                      >
                        <UserCheck className="size-3.5" />
                        Confirm with override
                      </Button>
                    ) : (
                      <Button size="sm" disabled>
                        <UserCheck className="size-3.5" />
                        Blocked by checklist
                      </Button>
                    )}
                  </div>
                )}
              </TabsContent>
            </Tabs>
          </div>
        )}
      </DialogContent>
    </Dialog>
    <PromptDialog spec={prompt} onClose={() => setPrompt(null)} />
    </>
  );
}
