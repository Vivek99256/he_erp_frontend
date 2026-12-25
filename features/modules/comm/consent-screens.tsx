'use client';
import * as React from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Download, Trash2 } from 'lucide-react';
import { AcademicScopeSelects } from '@/components/filters/academic-scope-selects';
import { Badge, StatusBadge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { Field } from '@/components/ui/field';
import { Input, SearchInput } from '@/components/ui/input';
import { DatePicker } from '@/components/ui/pickers';
import { Select } from '@/components/ui/select';
import { EmptyState, ErrorState } from '@/components/ui/states';
import { SCOPE_CHOOSE, useExamScope } from '@/features/exam/common';
import { day } from '@/features/finance/deposit/common';
import { today } from '@/features/office/common';
import { useLive } from '@/hooks/use-live';
import { deleteConsents, fetchConsentStudents, fetchConsents, saveConsent, type ConsentRow } from '@/services/comm-consent';
import { toast } from '@/stores/toast-store';
import { HEAD, ListCard, ListFilters, Loading, saveError, TABLE, TD, TH, useListState } from './common';
import { downloadCsv } from './sms-report-screen';

/** Add Consent: ask the parents of chosen students for a consent (legacy: add_consent_master). */
export function AddConsentScreen() {
  const { ready, institute_id, syear } = useLive();
  const { scope, setScope } = useExamScope();
  const chosen = !!scope.standardId && !!scope.divisionId;
  const cls = { standard_id: Number(scope.standardId), division_id: Number(scope.divisionId) };
  const q = useQuery({ queryKey: ['live', 'comm-consent-students', institute_id, syear, cls], queryFn: () => fetchConsentStudents(cls), enabled: ready && chosen, staleTime: 0, retry: false });
  const [selected, setSelected] = React.useState<Set<number>>(new Set());
  const [search, setSearch] = React.useState('');
  const [v, setV] = React.useState({ date: today(), title: '', accountable: '' });
  const [errors, setErrors] = React.useState<Record<string, string>>({});
  const [saving, setSaving] = React.useState(false);
  React.useEffect(() => { setSelected(new Set()); }, [scope.standardId, scope.divisionId]);
  const rows = q.data ?? [];
  const term = search.trim().toLowerCase();
  const shown = term ? rows.filter((r) => `${r.name} ${r.enrollment_no ?? ''}`.toLowerCase().includes(term)) : rows;
  const all = shown.length > 0 && shown.every((r) => selected.has(r.id));
  const toggle = (ids: number[], on: boolean) => setSelected((s) => { const n = new Set(s); ids.forEach((id) => (on ? n.add(id) : n.delete(id))); return n; });
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const bad: Record<string, string> = {};
    if (!v.title.trim()) bad.title = 'Title is required.';
    if (!v.accountable) bad.accountable_status = 'Choose the accountable status.';
    if (!selected.size) bad.student_ids = 'Choose at least one student.';
    setErrors(bad);
    if (Object.keys(bad).length) return;
    setSaving(true);
    try {
      toast.success('Saved', (await saveConsent({ ...cls, student_ids: [...selected], title: v.title.trim(), date: v.date, accountable_status: v.accountable })).message);
      setSelected(new Set()); setV({ date: today(), title: '', accountable: '' });
    } catch (err) { saveError(err, setErrors); } finally { setSaving(false); }
  };
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end gap-3">
        <AcademicScopeSelects value={scope} onChange={setScope} allLabels={SCOPE_CHOOSE} required={{ standard: true, division: true }} fieldClassName="w-52 max-w-full" />
      </div>
      {!chosen ? <Card><EmptyState title="Choose a class" description="Pick the semester and division to list its students." /></Card>
        : q.error ? <ErrorState description={(q.error as Error).message} onRetry={() => q.refetch()} />
          : !q.data ? <Loading />
            : rows.length === 0 ? <Card><EmptyState title="No students" description="Nobody is enrolled in this class for the chosen year." /></Card> : (
              <form onSubmit={submit} className="space-y-4" noValidate>
                <Card className="grid gap-3 p-4 sm:grid-cols-3">
                  <Field label="Date" required error={errors.date}>{(a) => <DatePicker id={a.id} value={v.date} onValueChange={(x) => setV((s) => ({ ...s, date: x }))} />}</Field>
                  <Field label="Title" required error={errors.title} helper="Up to 50 characters.">{(a) => <Input {...a} maxLength={50} value={v.title} onChange={(e) => setV((s) => ({ ...s, title: e.target.value }))} />}</Field>
                  <Field label="Accountable status" required error={errors.accountable_status}>{(a) => <Select {...a} value={v.accountable} placeholder="Choose status" onValueChange={(x) => setV((s) => ({ ...s, accountable: x }))} options={[{ value: 'Accountable', label: 'Accountable' }, { value: 'Non_Accountable', label: 'Non accountable' }]} />}</Field>
                </Card>
                <Card className="overflow-hidden">
                  <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
                    <p className="text-sm text-text-secondary">{selected.size} selected of {rows.length}</p>
                    <div className="w-64 max-w-full"><SearchInput aria-label="Search students" placeholder="Search name or enrolment no." value={search} onChange={(e) => setSearch(e.target.value)} onClear={() => setSearch('')} /></div>
                  </div>
                  <div className="max-h-[30rem] overflow-auto">
                    <table className={`${TABLE} min-w-[34rem]`}>
                      <thead className={`${HEAD} sticky top-0`}><tr><th className={`${TH} w-10`}><Checkbox aria-label="Select everyone listed" checked={all ? true : selected.size ? 'indeterminate' : false} onCheckedChange={(x) => toggle(shown.map((r) => r.id), x === true)} /></th><th className={TH}>Student</th><th className={TH}>Enrolment no.</th><th className={TH}>Class</th><th className={TH}>Mobile</th></tr></thead>
                      <tbody className="divide-y divide-border">
                        {shown.map((r) => (
                          <tr key={r.id} className="hover:bg-background/60">
                            <td className={TD}><Checkbox aria-label={`Select ${r.name}`} checked={selected.has(r.id)} onCheckedChange={(x) => toggle([r.id], x === true)} /></td>
                            <td className={`${TD} font-medium`}>{r.name}</td><td className={TD}>{r.enrollment_no ?? '-'}</td><td className={TD}>{r.standard} / {r.division}</td><td className={TD}>{r.mobile ?? '-'}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </Card>
                <div className="flex flex-wrap items-center justify-end gap-3">
                  {errors.student_ids && <p role="alert" className="text-support text-danger-fg">{errors.student_ids}</p>}
                  <Button type="submit" loading={saving}>Add consent for {selected.size}</Button>
                </div>
              </form>
            )}
    </div>
  );
}

/** Consent list with date filters; "removable" adds tick boxes and delete (Delete Consent), "report" adds the CSV (Consent Report). */
function ConsentList({ mode }: { mode: 'report' | 'removable' }) {
  const list = useListState();
  const qc = useQueryClient();
  const [from, setFrom] = React.useState('');
  const [to, setTo] = React.useState('');
  const [selected, setSelected] = React.useState<Set<number>>(new Set());
  const [confirming, setConfirming] = React.useState(false);
  const [busy, setBusy] = React.useState(false);
  React.useEffect(() => { list.setPage(1); }, [from, to]); // eslint-disable-line react-hooks/exhaustive-deps
  const params = { ...list.params, from: from || undefined, to: to || undefined };
  const q = useQuery({ queryKey: ['live', 'comm-consents', mode, list.institute_id, list.syear, list.term_id, params], queryFn: () => fetchConsents(mode, params), enabled: list.ready, staleTime: 0, retry: false });
  const rows = q.data?.data ?? [];
  const key = rows.map((r) => r.id).join(',');
  React.useEffect(() => { setSelected(new Set()); }, [key]);
  const removable = mode === 'removable';
  const all = rows.length > 0 && rows.every((r) => selected.has(r.id));
  const exportCsv = async () => {
    setBusy(true);
    try {
      const d = await fetchConsents(mode, { ...params, export: 1 });
      downloadCsv('consent-report.csv', ['Date', 'Title', 'Student', 'Enrolment no.', 'Semester', 'Division', 'Mobile', 'Accountable', 'Parent response', 'Created by'],
        d.data.map((r) => [r.date, r.title, r.student, r.enrollment_no, r.standard, r.division, r.mobile, r.accountable ? 'Accountable' : 'Not accountable', r.status ?? 'Pending', r.created_by]));
    } catch (err) { toast.error('Not downloaded', (err as Error).message); } finally { setBusy(false); }
  };
  const remove = async () => {
    setBusy(true);
    try {
      toast.success('Deleted', (await deleteConsents([...selected])).message);
      setSelected(new Set());
      qc.invalidateQueries({ queryKey: ['live', 'comm-consents'] });
    } catch (err) { toast.error('Not deleted', (err as Error).message); } finally { setBusy(false); setConfirming(false); }
  };
  return (
    <div className="space-y-4">
      <ListFilters scope={list.scope} onScope={list.setScope} search={list.search} onSearch={list.setSearch} placeholder="Search student or title"
        action={removable
          ? <Button variant="destructive" disabled={!selected.size} onClick={() => setConfirming(true)}><Trash2 className="size-3.5" />Delete {selected.size || ''}</Button>
          : <Button variant="outline" onClick={exportCsv} disabled={busy || !q.data?.meta.total}><Download className="size-3.5" />{busy ? 'Preparing' : 'Download CSV'}</Button>}>
        <Field label="From date" className="w-40">{(a) => <DatePicker id={a.id} value={from} onValueChange={setFrom} placeholder="Any" />}</Field>
        <Field label="To date" className="w-40">{(a) => <DatePicker id={a.id} value={to} min={from || undefined} onValueChange={setTo} placeholder="Any" />}</Field>
        {(from || to) && <Button variant="ghost" size="sm" onClick={() => { setFrom(''); setTo(''); }}>Clear dates</Button>}
      </ListFilters>
      <ListCard<ConsentRow> query={q} list={list} rows={q.data?.data} meta={q.data?.meta} filtered={list.filtered || !!(from || to)} minWidth="min-w-[56rem]"
        empty={{ title: 'No consents', description: 'No consent was added for this term.' }}
        head={<>
          {removable && <th className={`${TH} w-10`}><Checkbox aria-label="Select everything on this page" checked={all ? true : selected.size ? 'indeterminate' : false} onCheckedChange={(x) => setSelected(x === true ? new Set(rows.map((r) => r.id)) : new Set())} /></th>}
          <th className={TH}>Date</th><th className={TH}>Title</th><th className={TH}>Student</th><th className={TH}>Class</th><th className={TH}>Mobile</th><th className={TH}>Accountable</th><th className={TH}>Parent response</th><th className={TH}>Created by</th>
        </>}
        row={(r) => (
          <tr key={r.id} className="hover:bg-background/60">
            {removable && <td className={TD}><Checkbox aria-label={`Select ${r.title} of ${r.student}`} checked={selected.has(r.id)} onCheckedChange={(x) => setSelected((s) => { const n = new Set(s); if (x === true) n.add(r.id); else n.delete(r.id); return n; })} /></td>}
            <td className={`${TD} whitespace-nowrap`}>{day(r.date)}</td>
            <td className={`${TD} font-medium`}>{r.title}</td>
            <td className={TD}>{r.student}<span className="block text-support text-text-secondary">{r.enrollment_no}</span></td>
            <td className={TD}>{r.standard}{r.division ? ` / ${r.division}` : ''}</td>
            <td className={TD}>{r.mobile ?? '-'}</td>
            <td className={TD}><Badge variant={r.accountable ? 'default' : 'neutral'}>{r.accountable ? 'Accountable' : 'Not accountable'}</Badge></td>
            <td className={TD}><StatusBadge status={r.status ?? 'Pending'} /></td>
            <td className={TD}>{r.created_by ?? '-'}</td>
          </tr>
        )} />
      <Dialog open={confirming} onOpenChange={(o) => !o && !busy && setConfirming(false)}>
        <DialogContent title={`Delete ${selected.size} consent(s)?`} size="sm">
          <p className="text-sm text-text-secondary">The selected consents and any answer the parents gave are removed for good.</p>
          <div className="mt-4 flex justify-end gap-2 border-t border-border pt-3">
            <Button type="button" variant="outline" disabled={busy} onClick={() => setConfirming(false)}>Cancel</Button>
            <Button type="button" variant="destructive" loading={busy} onClick={remove}>Delete</Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}

export const DeleteConsentScreen = () => <ConsentList mode="removable" />;
export const ConsentReportScreen = () => <ConsentList mode="report" />;
