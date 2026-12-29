'use client';
import * as React from 'react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { Field } from '@/components/ui/field';
import { Input, Textarea } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import type { Certificate } from '@/services/certifications';

export const NONE = 'none';
export const STATUS: Record<string, { label: string; variant: 'success' | 'warning' | 'danger' | 'neutral' }> = {
  valid: { label: 'Valid', variant: 'success' }, expiring: { label: 'Expiring soon', variant: 'warning' }, expired: { label: 'Expired', variant: 'danger' },
  revoked: { label: 'Revoked', variant: 'danger' }, pending: { label: 'Waiting to be verified', variant: 'neutral' }, verified: { label: 'Verified', variant: 'success' },
  rejected: { label: 'Rejected', variant: 'danger' },
};
export const Chip = ({ value }: { value: string }) => <Badge variant={STATUS[value]?.variant ?? 'neutral'}>{STATUS[value]?.label ?? value}</Badge>;
export const picks = (rows: { id: number; name: string }[] | undefined, none: string) => [{ value: NONE, label: none }, ...(rows ?? []).map((r) => ({ value: String(r.id), label: r.name }))];
export const pick = (v: string) => (v === NONE ? null : Number(v));

/** One certificate. `employees` is given on the staff screen, where the holder is chosen. */
export function CertificateForm({ certificate, employees, requirements, competencies, onSave, onClose }: {
  certificate: Certificate | null; employees?: { id: number; name: string }[]; requirements?: { id: number; name: string }[]; competencies?: { id: number; name: string }[];
  onSave: (body: Record<string, unknown>) => Promise<boolean>; onClose: () => void;
}) {
  const id = (v: number | null | undefined) => (v ? String(v) : NONE);
  const [v, setV] = React.useState({
    name: certificate?.name ?? '', user_id: id(certificate?.user_id), requirement_id: id(certificate?.requirement_id), competency_id: id(certificate?.competency_id),
    certification_type: certificate?.certification_type ?? '', issuing_body: certificate?.issuing_body ?? '', credential_id: certificate?.credential_id ?? '',
    link: certificate?.link ?? '', issued_date: certificate?.issued_date ?? '', expiry_date: certificate?.expiry_date ?? '', notes: certificate?.notes ?? '',
  });
  const [busy, setBusy] = React.useState(false);
  const set = (patch: Partial<typeof v>) => setV((s) => ({ ...s, ...patch }));
  const save = async () => {
    setBusy(true);
    const body: Record<string, unknown> = {
      name: v.name.trim(), requirement_id: pick(v.requirement_id), certification_type: v.certification_type || null, issuing_body: v.issuing_body || null,
      credential_id: v.credential_id || null, link: v.link.trim() || null, issued_date: v.issued_date || null, expiry_date: v.expiry_date || null, notes: v.notes || null,
      ...(employees ? { user_id: pick(v.user_id), competency_id: pick(v.competency_id) } : {}),
    };
    if (await onSave(body)) onClose();
    setBusy(false);
  };

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent size="lg" title={certificate ? 'Edit certificate' : 'Add certificate'} description="A certificate waits until somebody verifies it.">
        <div className="max-h-[70vh] space-y-3 overflow-y-auto">
          <div className="grid gap-3 sm:grid-cols-2">
            {employees && <Field label="Employee" required>{(p) => <Select {...p} value={v.user_id} onValueChange={(user_id) => set({ user_id })} options={picks(employees, 'Select employee')} />}</Field>}
            <Field label="For requirement">{(p) => <Select {...p} value={v.requirement_id} onValueChange={(r) => set({ requirement_id: r, ...(!v.name && r !== NONE ? { name: requirements?.find((x) => String(x.id) === r)?.name ?? '' } : {}) })} options={picks(requirements, 'Not linked')} />}</Field>
            <Field label="Certification name" required>{(p) => <Input {...p} maxLength={191} value={v.name} onChange={(e) => set({ name: e.target.value })} />}</Field>
            <Field label="Type">{(p) => <Input {...p} maxLength={100} value={v.certification_type} onChange={(e) => set({ certification_type: e.target.value })} />}</Field>
            <Field label="Issuing body">{(p) => <Input {...p} maxLength={191} value={v.issuing_body} onChange={(e) => set({ issuing_body: e.target.value })} />}</Field>
            <Field label="Credential ID">{(p) => <Input {...p} maxLength={191} value={v.credential_id} onChange={(e) => set({ credential_id: e.target.value })} />}</Field>
            {competencies && <Field label="Competency">{(p) => <Select {...p} value={v.competency_id} onValueChange={(competency_id) => set({ competency_id })} options={picks(competencies, 'Not set')} />}</Field>}
            <Field label="Issue date">{(p) => <Input {...p} type="date" value={v.issued_date} onChange={(e) => set({ issued_date: e.target.value })} />}</Field>
            <Field label="Expiry date">{(p) => <Input {...p} type="date" value={v.expiry_date} onChange={(e) => set({ expiry_date: e.target.value })} />}</Field>
          </div>
          <Field label="Certificate link" helper="A web address where the certificate can be seen.">{(p) => <Input {...p} maxLength={500} value={v.link} onChange={(e) => set({ link: e.target.value })} placeholder="https://" />}</Field>
          <Field label="Notes">{(p) => <Textarea {...p} rows={2} value={v.notes} onChange={(e) => set({ notes: e.target.value })} />}</Field>
        </div>
        <div className="flex justify-end gap-2 pt-3">
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button loading={busy} disabled={!v.name.trim() || (!!employees && v.user_id === NONE)} onClick={save}>Save certificate</Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
