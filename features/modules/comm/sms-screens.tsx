'use client';
import * as React from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Send } from 'lucide-react';
import { AcademicScopeSelects, EMPTY_ACADEMIC_SCOPE } from '@/components/filters/academic-scope-selects';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { Field } from '@/components/ui/field';
import { SearchInput, Textarea } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { EmptyState, ErrorState } from '@/components/ui/states';
import { SCOPE_CHOOSE, useExamScope } from '@/features/exam/common';
import { useLive } from '@/hooks/use-live';
import { fetchParentRecipients, fetchParentSetup, fetchStaffRecipients, fetchStaffSetup, sendParentSms, sendStaffSms, type SmsTemplate } from '@/services/comm-sms';
import { toast } from '@/stores/toast-store';
import { HEAD, Loading, TABLE, TD, TH } from './common';

type Person = { id: number; name: string; number: string | null; valid: boolean };
type Column<T> = { label: string; cell: (r: T) => React.ReactNode };

/** Recipient table with search and tick boxes, message box with templates, and a confirmation before anything is sent. */
function Composer<T extends Person>({ rows, columns, templates, gateway, scopeKey, onSend }: {
  rows: T[]; columns: Column<T>[]; templates: SmsTemplate[]; gateway: boolean; scopeKey: string; onSend: (ids: number[], text: string) => Promise<{ message: string }>;
}) {
  const qc = useQueryClient();
  const [selected, setSelected] = React.useState<Set<number>>(new Set());
  const [text, setText] = React.useState('');
  const [template, setTemplate] = React.useState('');
  const [search, setSearch] = React.useState('');
  const [confirming, setConfirming] = React.useState(false);
  const [sending, setSending] = React.useState(false);
  React.useEffect(() => { setSelected(new Set()); }, [scopeKey]);
  const term = search.trim().toLowerCase();
  const shown = term ? rows.filter((r) => `${r.name} ${r.number ?? ''}`.toLowerCase().includes(term)) : rows;
  const usable = shown.filter((r) => r.valid);
  const chosen = rows.filter((r) => r.valid && selected.has(r.id));
  const all = usable.length > 0 && usable.every((r) => selected.has(r.id));
  const toggle = (ids: number[], on: boolean) => setSelected((s) => { const n = new Set(s); ids.forEach((id) => (on ? n.add(id) : n.delete(id))); return n; });
  const send = async () => {
    setSending(true);
    try {
      toast.success('Sent', (await onSend(chosen.map((r) => r.id), text.trim())).message);
      setSelected(new Set()); setText(''); setTemplate('');
      qc.invalidateQueries({ queryKey: ['live', 'comm-sms-report'] });
    } catch (err) { toast.error('Not sent', (err as Error).message); } finally { setSending(false); setConfirming(false); }
  };
  if (rows.length === 0) return <Card><EmptyState title="Nobody to message" description="No active records match this choice." /></Card>;
  return (
    <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_22rem]">
      <Card className="order-2 overflow-hidden xl:order-1">
        <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
          <p className="text-sm text-text-secondary">{chosen.length} selected of {rows.length}{rows.some((r) => !r.valid) ? ` · ${rows.filter((r) => !r.valid).length} without a usable number` : ''}</p>
          <div className="w-64 max-w-full"><SearchInput aria-label="Search by name or number" placeholder="Search name or number" value={search} onChange={(e) => setSearch(e.target.value)} onClear={() => setSearch('')} /></div>
        </div>
        <div className="max-h-[32rem] overflow-auto">
          <table className={`${TABLE} min-w-[40rem]`}>
            <thead className={`${HEAD} sticky top-0`}><tr>
              <th className={`${TH} w-10`}><Checkbox aria-label="Select everyone listed" checked={all ? true : chosen.length ? 'indeterminate' : false} onCheckedChange={(v) => toggle(usable.map((r) => r.id), v === true)} /></th>
              <th className={TH}>Name</th>{columns.map((c) => <th key={c.label} className={TH}>{c.label}</th>)}<th className={TH}>Mobile</th>
            </tr></thead>
            <tbody className="divide-y divide-border">
              {shown.map((r) => (
                <tr key={r.id} className="hover:bg-background/60">
                  <td className={TD}><Checkbox aria-label={`Select ${r.name}`} disabled={!r.valid} checked={selected.has(r.id)} onCheckedChange={(v) => toggle([r.id], v === true)} /></td>
                  <td className={`${TD} font-medium`}>{r.name}</td>
                  {columns.map((c) => <td key={c.label} className={TD}>{c.cell(r)}</td>)}
                  <td className={TD}>{r.number ? <>{r.number}{!r.valid && <span className="block text-support text-warning-fg">Not a usable number</span>}</> : <span className="text-text-secondary">No number</span>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
      <Card className="order-1 h-fit space-y-3 p-4 xl:order-2">
        {templates.length > 0 && (
          <Field label="SMS template">{(a) => <Select {...a} value={template} placeholder="Choose a template" options={templates.map((t) => ({ value: String(t.id), label: t.name }))}
            onValueChange={(v) => { setTemplate(v); setText(templates.find((t) => String(t.id) === v)?.content ?? ''); }} />}</Field>
        )}
        <Field label="Message" required helper={`${text.length} / 500 characters · about ${Math.max(1, Math.ceil(text.length / 160))} SMS per person`}>{(a) => <Textarea {...a} rows={6} maxLength={500} value={text} onChange={(e) => setText(e.target.value)} />}</Field>
        <Button className="w-full" disabled={!gateway || !chosen.length || !text.trim()} onClick={() => setConfirming(true)}><Send className="size-3.5" />Send SMS to {chosen.length}</Button>
        {(!chosen.length || !text.trim()) && gateway && <p className="text-support text-text-secondary">Choose who to message and write the text.</p>}
      </Card>
      <Dialog open={confirming} onOpenChange={(o) => !o && !sending && setConfirming(false)}>
        <DialogContent title="Send this SMS?" size="sm">
          <p className="text-sm text-text-secondary">It goes to {chosen.length} {chosen.length === 1 ? 'person' : 'people'} now and cannot be taken back.</p>
          <p className="mt-3 whitespace-pre-wrap rounded-control border border-border bg-background p-3 text-sm">{text.trim()}</p>
          <div className="mt-4 flex justify-end gap-2 border-t border-border pt-3">
            <Button type="button" variant="outline" disabled={sending} onClick={() => setConfirming(false)}>Cancel</Button>
            <Button type="button" loading={sending} onClick={send}>Send now</Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}

const GatewayMissing = () => <Alert variant="warning" title="SMS is not set up">Add the SMS gateway of this institute in the SMS API settings. Until then nothing can be sent.</Alert>;

/** Send SMS Parents (legacy: send_sms_parents). */
export function SmsParentsScreen() {
  const { ready, institute_id, syear } = useLive();
  const { scope, setScope } = useExamScope();
  const [numberType, setNumberType] = React.useState('mobile');
  const setup = useQuery({ queryKey: ['live', 'comm-sms-parent-setup', institute_id], queryFn: fetchParentSetup, enabled: ready, retry: false });
  const chosen = !!scope.standardId && !!scope.divisionId;
  const cls = { standard_id: Number(scope.standardId), division_id: Number(scope.divisionId), number_type: numberType };
  const list = useQuery({ queryKey: ['live', 'comm-sms-parents', institute_id, syear, cls], queryFn: () => fetchParentRecipients(cls), enabled: ready && chosen, staleTime: 0, retry: false });
  if (setup.error) return <ErrorState description={(setup.error as Error).message} onRetry={() => setup.refetch()} />;
  if (!setup.data) return <Loading />;
  return (
    <div className="space-y-4">
      {!setup.data.gateway && <GatewayMissing />}
      <div className="flex flex-wrap items-end gap-3">
        <AcademicScopeSelects value={scope} onChange={setScope} allLabels={SCOPE_CHOOSE} required={{ standard: true, division: true }} fieldClassName="w-52 max-w-full" />
        <Field label="Send to" className="w-44">{(a) => <Select {...a} value={numberType} onValueChange={setNumberType} options={setup.data.number_types} />}</Field>
        {scope !== EMPTY_ACADEMIC_SCOPE && (scope.gradeId || scope.standardId) && <Button variant="ghost" size="sm" onClick={() => setScope(EMPTY_ACADEMIC_SCOPE)}>Clear</Button>}
      </div>
      {!chosen ? <Card><EmptyState title="Choose a class" description="Pick the semester and division to list its students." /></Card>
        : list.error ? <ErrorState description={(list.error as Error).message} onRetry={() => list.refetch()} />
          : !list.data ? <Loading />
            : <Composer rows={list.data} templates={setup.data.templates} gateway={setup.data.gateway} scopeKey={`${scope.standardId}-${scope.divisionId}-${numberType}`}
              columns={[{ label: 'Enrolment no.', cell: (r) => r.enrollment_no ?? '-' }, { label: 'Class', cell: (r) => `${r.standard ?? '-'} / ${r.division ?? '-'}` }]}
              onSend={(ids, text) => sendParentSms({ ...cls, student_ids: ids, text, confirm: true })} />}
    </div>
  );
}

/** Send SMS Staff (legacy: send_sms_staff). */
export function SmsStaffScreen() {
  const { ready, institute_id } = useLive();
  const [profile, setProfile] = React.useState('all');
  const [department, setDepartment] = React.useState('all');
  React.useEffect(() => { setProfile('all'); setDepartment('all'); }, [institute_id]);
  const setup = useQuery({ queryKey: ['live', 'comm-sms-staff-setup', institute_id], queryFn: fetchStaffSetup, enabled: ready, retry: false });
  const params = { profile_id: profile === 'all' ? undefined : profile, department_id: department === 'all' ? undefined : department };
  const list = useQuery({ queryKey: ['live', 'comm-sms-staff', institute_id, params], queryFn: () => fetchStaffRecipients(params), enabled: ready, staleTime: 0, retry: false });
  if (setup.error || list.error) return <ErrorState description={((setup.error ?? list.error) as Error).message} onRetry={() => { setup.refetch(); list.refetch(); }} />;
  if (!setup.data) return <Loading />;
  return (
    <div className="space-y-4">
      {!setup.data.gateway && <GatewayMissing />}
      <div className="flex flex-wrap items-end gap-3">
        <Field label="User profile" className="w-56">{(a) => <Select {...a} value={profile} onValueChange={setProfile} options={[{ value: 'all', label: 'All profiles' }, ...setup.data.profiles.map((p) => ({ value: String(p.id), label: p.name }))]} />}</Field>
        {setup.data.departments.length > 0 && <Field label="Department" className="w-56">{(a) => <Select {...a} value={department} onValueChange={setDepartment} options={[{ value: 'all', label: 'All departments' }, ...setup.data.departments.map((d) => ({ value: String(d.id), label: d.name }))]} />}</Field>}
      </div>
      {!list.data ? <Loading /> : <Composer rows={list.data} templates={setup.data.templates} gateway={setup.data.gateway} scopeKey={`${profile}-${department}`}
        columns={[{ label: 'Department', cell: (r) => r.department ?? '-' }, { label: 'Profile', cell: (r) => r.profile ?? '-' }]}
        onSend={(ids, text) => sendStaffSms({ staff_ids: ids, text, confirm: true })} />}
    </div>
  );
}
