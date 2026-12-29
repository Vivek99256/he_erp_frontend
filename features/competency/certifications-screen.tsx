'use client';
import * as React from 'react';
import { keepPreviousData, useQuery, useQueryClient } from '@tanstack/react-query';
import { Ban, Check, Download, ExternalLink, Pencil, Plus, Search, Trash2, X } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { ConfirmDialog, Dialog, DialogContent } from '@/components/ui/dialog';
import { Field } from '@/components/ui/field';
import { Input, Textarea } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { EmptyState, ErrorState } from '@/components/ui/states';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useLive } from '@/hooks/use-live';
import { fmtDate } from '@/lib/mock/gen';
import {
  bulkCertificates, deleteRequirementRule, fetchCertificates, fetchCertificationOptions, fetchRequirementRules, saveCertificate, saveRequirementRule,
  type CertificationOptions, type Requirement, type StaffCertificate,
} from '@/services/certifications';
import { toast } from '@/stores/toast-store';
import { CertificateForm, Chip, NONE, pick, picks, STATUS } from './certification-form';
import { downloadCsv } from './csv';
import { Loading, Table, Td } from './shared';

function useRun() {
  const qc = useQueryClient();
  return async (action: () => Promise<{ message: string }>) => {
    try {
      toast.success((await action()).message);
      ['certificates', 'certification-rules', 'certification-options'].forEach((k) => qc.invalidateQueries({ queryKey: ['live', k] }));
      return true;
    } catch (e) { toast.error((e as Error).message); return false; }
  };
}

/** People & Competency > Capability Intelligence > Certifications. */
export function CertificationsScreen() {
  const { ready } = useLive();
  const [tab, setTab] = React.useState('certificates');
  const options = useQuery({ queryKey: ['live', 'certification-options'], queryFn: fetchCertificationOptions, enabled: ready });

  return (
    <div className="space-y-4">
      <Tabs value={tab} onValueChange={setTab}>
        <TabsList aria-label="Certification sections">
          <TabsTrigger value="certificates">Certifications</TabsTrigger>
          <TabsTrigger value="requirements">Requirements and compliance</TabsTrigger>
        </TabsList>
      </Tabs>
      {tab === 'certificates' ? <Certificates options={options.data} /> : <Requirements options={options.data} />}
    </div>
  );
}

function Certificates({ options }: { options?: CertificationOptions }) {
  const { ready } = useLive();
  const [f, setF] = React.useState({ q: '', status: NONE, verification: NONE, department_id: NONE });
  const [page, setPage] = React.useState(1);
  const [edit, setEdit] = React.useState<StaffCertificate | 'new' | null>(null);
  const [picked, setPicked] = React.useState<number[]>([]);
  const [confirm, setConfirm] = React.useState<{ ids: number[]; action: 'delete' | 'revoke' } | null>(null);
  const run = useRun();
  const set = (patch: Partial<typeof f>) => { setF((v) => ({ ...v, ...patch })); setPage(1); setPicked([]); };
  const clean = (v: string) => (v === NONE ? undefined : v);
  const params = { q: f.q.trim(), status: clean(f.status), verification: clean(f.verification), department_id: clean(f.department_id), page };
  const list = useQuery({ queryKey: ['live', 'certificates', params], queryFn: () => fetchCertificates(params), enabled: ready, placeholderData: keepPreviousData });
  const meta = list.data?.meta;
  const rows = list.data?.data ?? [];
  const pages = meta ? Math.max(1, Math.ceil(meta.total / meta.per_page)) : 1;
  const bulk = async (ids: number[], action: string) => { if (await run(() => bulkCertificates(ids, action))) { setPicked([]); setConfirm(null); } };
  const download = () => downloadCsv('certifications.csv', ['Employee', 'Certification', 'Issuing body', 'Credential ID', 'Issued', 'Expires', 'Status', 'Verification'],
    rows.map((c) => [c.employee, c.name, c.issuing_body, c.credential_id, c.issued_date, c.expiry_date, STATUS[c.status].label, STATUS[c.verification_status].label]));

  return (
    <>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-5">
        {([['All certifications', 'total'], ['Valid', 'valid'], ['Expiring soon', 'expiring'], ['Expired', 'expired'], ['Waiting to be verified', 'pending']] as const).map(([label, key]) => (
          <Card key={key} className="p-3"><p className="text-support text-text-secondary">{label}</p><p className="text-lg font-semibold tabular text-navy">{meta ? meta.counts[key] : '-'}</p></Card>
        ))}
      </div>
      <Card className="overflow-hidden">
        <div className="flex flex-wrap items-center gap-2 border-b border-border p-3">
          <div className="min-w-52 flex-1"><Input aria-label="Search certifications" leading={<Search aria-hidden />} value={f.q} onChange={(e) => set({ q: e.target.value })} placeholder="Search name, employee or credential…" /></div>
          <Select className="w-48" aria-label="Status" value={f.status} onValueChange={(status) => set({ status })} options={[{ value: NONE, label: 'Status: all' }, ...['valid', 'expiring', 'expired', 'revoked'].map((value) => ({ value, label: STATUS[value].label }))]} />
          <Select className="w-48" aria-label="Verification" value={f.verification} onValueChange={(verification) => set({ verification })} options={[{ value: NONE, label: 'Verification: all' }, ...['pending', 'verified', 'rejected'].map((value) => ({ value, label: STATUS[value].label }))]} />
          <Select className="w-48" aria-label="Department" value={f.department_id} onValueChange={(department_id) => set({ department_id })} options={picks(options?.departments, 'Department: all')} />
          <Button variant="outline" disabled={!rows.length} onClick={download}><Download />Export page</Button>
          <Button onClick={() => setEdit('new')}><Plus />Add certification</Button>
        </div>
        {picked.length > 0 && (
          <div className="flex flex-wrap items-center gap-2 border-b border-border bg-primary-soft p-3 text-sm text-navy">
            <span>{picked.length} selected</span>
            <Button size="sm" onClick={() => bulk(picked, 'verify')}><Check />Verify</Button>
            <Button size="sm" variant="outline" onClick={() => bulk(picked, 'reject')}><X />Reject</Button>
            <Button size="sm" variant="outline" onClick={() => setConfirm({ ids: picked, action: 'revoke' })}><Ban />Revoke</Button>
            <Button size="sm" variant="outline" onClick={() => setConfirm({ ids: picked, action: 'delete' })}><Trash2 />Delete</Button>
          </div>
        )}
        {list.isError ? <ErrorState description={(list.error as Error).message} onRetry={() => list.refetch()} />
          : !list.data ? <Loading />
          : rows.length === 0 ? <EmptyState title="No certifications" description="Certificates added here, or by staff on My Certifications, are listed." />
          : (
            <>
              <Table head={['', 'Employee', 'Certification', 'Expiry', 'Status', 'Verification', 'Actions']}>
                {rows.map((c) => (
                  <tr key={c.id}>
                    <Td><input type="checkbox" aria-label={`Select ${c.name} of ${c.employee}`} checked={picked.includes(c.id)} onChange={(e) => setPicked((s) => (e.target.checked ? [...s, c.id] : s.filter((i) => i !== c.id)))} /></Td>
                    <Td><span className="font-medium text-navy">{c.employee}</span><span className="block text-support text-text-secondary">{c.jobrole ?? 'No job role'}</span></Td>
                    <Td>{c.name}<span className="block text-support text-text-secondary">{[c.issuing_body, c.credential_id].filter(Boolean).join(' · ')}</span></Td>
                    <Td className="whitespace-nowrap">{c.expiry_date ? fmtDate(c.expiry_date) : 'No expiry'}</Td>
                    <Td><Chip value={c.status} /></Td>
                    <Td><Chip value={c.verification_status} /></Td>
                    <Td className="whitespace-nowrap">
                      {c.link && <a href={c.link} target="_blank" rel="noreferrer" aria-label={`Open ${c.name}`} className="mr-1 inline-block align-middle text-primary"><ExternalLink className="size-4" /></a>}
                      {c.verification_status !== 'verified' && <Button variant="ghost" size="icon-sm" aria-label={`Verify ${c.name} of ${c.employee}`} onClick={() => bulk([c.id], 'verify')}><Check /></Button>}
                      <Button variant="ghost" size="icon-sm" aria-label={`Edit ${c.name} of ${c.employee}`} onClick={() => setEdit(c)}><Pencil /></Button>
                      <Button variant="ghost" size="icon-sm" aria-label={`Delete ${c.name} of ${c.employee}`} onClick={() => setConfirm({ ids: [c.id], action: 'delete' })}><Trash2 /></Button>
                    </Td>
                  </tr>
                ))}
              </Table>
              <div className="flex items-center justify-between gap-2 border-t border-border p-3 text-sm text-text-secondary">
                <span>{meta?.total} certifications · page {page} of {pages}</span>
                <div className="flex gap-2">
                  <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => { setPage(page - 1); setPicked([]); }}>Previous</Button>
                  <Button variant="outline" size="sm" disabled={page >= pages} onClick={() => { setPage(page + 1); setPicked([]); }}>Next</Button>
                </div>
              </div>
            </>
          )}
      </Card>
      {edit && <CertificateForm certificate={edit === 'new' ? null : edit} employees={options?.employees ?? []} requirements={options?.requirements} competencies={options?.competencies}
        onClose={() => setEdit(null)} onSave={(body) => run(() => saveCertificate(edit === 'new' ? null : edit.id, body))} />}
      <ConfirmDialog open={!!confirm} onOpenChange={(o) => !o && setConfirm(null)} title={confirm?.action === 'revoke' ? 'Revoke the certificate?' : 'Delete the certificate?'}
        description={`${confirm?.ids.length ?? 0} selected.`} confirmLabel={confirm?.action === 'revoke' ? 'Revoke' : 'Delete'} destructive onConfirm={() => confirm && bulk(confirm.ids, confirm.action)} />
    </>
  );
}

function Requirements({ options }: { options?: CertificationOptions }) {
  const { ready } = useLive();
  const list = useQuery({ queryKey: ['live', 'certification-rules'], queryFn: fetchRequirementRules, enabled: ready });
  const [edit, setEdit] = React.useState<Requirement | 'new' | null>(null);
  const [removing, setRemoving] = React.useState<Requirement | null>(null);
  const [missing, setMissing] = React.useState<Requirement | null>(null);
  const run = useRun();

  return (
    <Card className="overflow-hidden">
      <div className="flex justify-end border-b border-border p-3"><Button onClick={() => setEdit('new')}><Plus />New requirement</Button></div>
      {list.isError ? <ErrorState description={(list.error as Error).message} onRetry={() => list.refetch()} />
        : !list.data ? <Loading />
        : list.data.length === 0 ? <EmptyState title="No requirements" description="Say which certificates a job role or department must hold." />
        : (
          <Table head={['Requirement', 'Applies to', 'Renewal', 'Compliance', 'Status', 'Actions']}>
            {list.data.map((r) => (
              <tr key={r.id}>
                <Td><span className="font-medium text-navy">{r.name}</span> <Badge variant="neutral">{r.is_mandatory ? 'Mandatory' : 'Optional'}</Badge><span className="block text-support text-text-secondary">{[r.issuing_body, r.certification_type].filter(Boolean).join(' · ')}</span></Td>
                <Td>{[r.jobrole, r.department].filter(Boolean).join(' · ') || 'Everyone'}</Td>
                <Td>{r.validity_months ? `Every ${r.validity_months} months` : 'Does not expire'}</Td>
                <Td><span className="tabular">{r.held} of {r.applies}</span>{r.missing.length > 0 && <Button variant="ghost" size="sm" onClick={() => setMissing(r)}>Who is missing</Button>}</Td>
                <Td><Badge variant={r.status === 'active' ? 'success' : 'neutral'}>{r.status === 'active' ? 'Active' : 'Archived'}</Badge></Td>
                <Td className="whitespace-nowrap">
                  <Button variant="ghost" size="icon-sm" aria-label={`Edit ${r.name}`} onClick={() => setEdit(r)}><Pencil /></Button>
                  <Button variant="ghost" size="icon-sm" aria-label={`Delete ${r.name}`} onClick={() => setRemoving(r)}><Trash2 /></Button>
                </Td>
              </tr>
            ))}
          </Table>
        )}
      {edit && <RequirementForm requirement={edit === 'new' ? null : edit} options={options} onClose={() => setEdit(null)} />}
      {missing && (
        <Dialog open onOpenChange={(o) => !o && setMissing(null)}>
          <DialogContent title={`Without "${missing.name}"`} description={`${missing.applies - missing.held} of ${missing.applies} people`}>
            <ul className="max-h-80 divide-y divide-border overflow-y-auto text-sm text-navy">{missing.missing.map((n, i) => <li key={i} className="py-1.5">{n}</li>)}</ul>
          </DialogContent>
        </Dialog>
      )}
      <ConfirmDialog open={!!removing} onOpenChange={(o) => !o && setRemoving(null)} title="Delete this requirement?" description={removing?.name ?? ''} confirmLabel="Delete" destructive
        onConfirm={async () => { if (removing && await run(() => deleteRequirementRule(removing.id))) setRemoving(null); }} />
    </Card>
  );
}

function RequirementForm({ requirement: r, options, onClose }: { requirement: Requirement | null; options?: CertificationOptions; onClose: () => void }) {
  const id = (v: number | null | undefined) => (v ? String(v) : NONE);
  const [v, setV] = React.useState({
    name: r?.name ?? '', certification_type: r?.certification_type ?? '', issuing_body: r?.issuing_body ?? '', description: r?.description ?? '',
    department_id: id(r?.department_id), jobrole_id: id(r?.jobrole_id), competency_id: id(r?.competency_id), is_mandatory: r && !r.is_mandatory ? '0' : '1',
    validity_months: String(r?.validity_months ?? ''), renewal_reminder_days: String(r?.renewal_reminder_days ?? 30), grace_period_days: String(r?.grace_period_days ?? 0), status: r?.status ?? 'active',
  });
  const [busy, setBusy] = React.useState(false);
  const run = useRun();
  const set = (patch: Partial<typeof v>) => setV((s) => ({ ...s, ...patch }));
  const save = async () => {
    setBusy(true);
    const ok = await run(() => saveRequirementRule(r?.id ?? null, {
      ...v, name: v.name.trim(), certification_type: v.certification_type || null, issuing_body: v.issuing_body || null, description: v.description || null,
      department_id: pick(v.department_id), jobrole_id: pick(v.jobrole_id), competency_id: pick(v.competency_id), is_mandatory: v.is_mandatory === '1',
      validity_months: Number(v.validity_months) || null, renewal_reminder_days: Number(v.renewal_reminder_days) || 0, grace_period_days: Number(v.grace_period_days) || 0,
    }));
    setBusy(false);
    if (ok) onClose();
  };

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent size="lg" title={r ? 'Edit requirement' : 'New requirement'} description="Who must hold which certificate.">
        <div className="max-h-[70vh] space-y-3 overflow-y-auto">
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Certification name" required>{(p) => <Input {...p} maxLength={191} value={v.name} onChange={(e) => set({ name: e.target.value })} />}</Field>
            <Field label="Type">{(p) => <Input {...p} maxLength={100} value={v.certification_type} onChange={(e) => set({ certification_type: e.target.value })} />}</Field>
            <Field label="Issuing body">{(p) => <Input {...p} maxLength={191} value={v.issuing_body} onChange={(e) => set({ issuing_body: e.target.value })} />}</Field>
            <Field label="Need">{(p) => <Select {...p} value={v.is_mandatory} onValueChange={(is_mandatory) => set({ is_mandatory })} options={[{ value: '1', label: 'Mandatory' }, { value: '0', label: 'Optional' }]} />}</Field>
            <Field label="Job role">{(p) => <Select {...p} value={v.jobrole_id} onValueChange={(jobrole_id) => set({ jobrole_id })} options={picks(options?.roles, 'All job roles')} />}</Field>
            <Field label="Department">{(p) => <Select {...p} value={v.department_id} onValueChange={(department_id) => set({ department_id })} options={picks(options?.departments, 'All departments')} />}</Field>
            <Field label="Competency">{(p) => <Select {...p} value={v.competency_id} onValueChange={(competency_id) => set({ competency_id })} options={picks(options?.competencies, 'Not set')} />}</Field>
            <Field label="Status">{(p) => <Select {...p} value={v.status} onValueChange={(status) => set({ status })} options={[{ value: 'active', label: 'Active' }, { value: 'archived', label: 'Archived' }]} />}</Field>
            <Field label="Valid for (months)">{(p) => <Input {...p} type="number" min={1} max={600} value={v.validity_months} onChange={(e) => set({ validity_months: e.target.value })} />}</Field>
            <Field label="Remind before (days)">{(p) => <Input {...p} type="number" min={0} max={365} value={v.renewal_reminder_days} onChange={(e) => set({ renewal_reminder_days: e.target.value })} />}</Field>
            <Field label="Grace period (days)">{(p) => <Input {...p} type="number" min={0} max={365} value={v.grace_period_days} onChange={(e) => set({ grace_period_days: e.target.value })} />}</Field>
          </div>
          <Field label="Description">{(p) => <Textarea {...p} rows={2} value={v.description} onChange={(e) => set({ description: e.target.value })} />}</Field>
        </div>
        <div className="flex justify-end gap-2 pt-3">
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button loading={busy} disabled={!v.name.trim()} onClick={save}>Save requirement</Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
