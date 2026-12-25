'use client';
import * as React from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Pencil } from 'lucide-react';
import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { EmptyState, ErrorState } from '@/components/ui/states';
import { useLive } from '@/hooks/use-live';
import { LiveError } from '@/lib/api/live';
import { fetchInstitutes, saveInstitute, type InstituteBody, type InstituteDetail } from '@/services/account-tools';
import { toast } from '@/stores/toast-store';
import { FormDialog } from '@/features/exam/common';
import { day, HEAD, Loading, TABLE, TD, TH } from '@/features/finance/deposit/common';

const TEXT: { key: keyof InstituteBody; label: string; required?: boolean; wide?: boolean }[] = [
  { key: 'SchoolName', label: 'Institute name', required: true, wide: true },
  { key: 'ShortCode', label: 'Short code', required: true },
  { key: 'ContactPerson', label: 'Contact person' },
  { key: 'Mobile', label: 'Mobile' },
  { key: 'Email', label: 'Email' },
  { key: 'FeeEmail', label: 'Fees email' },
  { key: 'ReceiptHeader', label: 'Receipt header', wide: true },
  { key: 'ReceiptAddress', label: 'Receipt address', wide: true },
  { key: 'ReceiptContact', label: 'Receipt contact' },
  { key: 'SortOrder', label: 'Sort order' },
  { key: 'cheque_return_charges', label: 'Cheque return charges (₹)' },
];

/** Manage Institute (Super Admin): the institutes of this client, with their details editable. Adding or removing an institute is not offered. */
export function ManageInstituteScreen() {
  const qc = useQueryClient();
  const { ready } = useLive();
  const q = useQuery({ queryKey: ['live', 'manage-institute'], queryFn: fetchInstitutes, enabled: ready, staleTime: 0, retry: false });
  const [editing, setEditing] = React.useState<InstituteDetail | null>(null);
  if (!ready || q.isLoading) return <Loading />;
  if (q.error) return <ErrorState description={(q.error as Error).message} onRetry={() => q.refetch()} />;
  const rows = q.data ?? [];
  return (
    <div className="space-y-4">
      <Alert variant="info">Change the details of an institute here. Adding or removing an institute is not available in this screen.</Alert>
      {rows.length === 0 ? <Card><EmptyState title="No institutes" description="No institute belongs to this account." /></Card> : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className={`${TABLE} min-w-[48rem]`}>
              <thead className={HEAD}><tr><th className={TH}>Institute</th><th className={TH}>Short code</th><th className={TH}>Type</th><th className={TH}>Contact</th><th className={TH}>Mobile</th><th className={TH}>Email</th><th className={TH}>Valid until</th><th className={`${TH} w-20 text-right`}>Actions</th></tr></thead>
              <tbody className="divide-y divide-border">
                {rows.map((r) => (
                  <tr key={r.id} className="hover:bg-background/60">
                    <td className={`${TD} font-medium`}>{r.SchoolName}{r.is_lms && <Badge variant="info" className="ml-2">LMS</Badge>}</td>
                    <td className={TD}>{r.ShortCode || '-'}</td>
                    <td className={`${TD} capitalize`}>{r.institute_type || '-'}</td>
                    <td className={TD}>{r.ContactPerson || '-'}</td>
                    <td className={TD}>{r.Mobile || '-'}</td>
                    <td className={TD}>{r.Email || '-'}</td>
                    <td className={TD}>{r.expire_date ? day(r.expire_date) : '-'}</td>
                    <td className={`${TD} text-right`}><Button size="sm" variant="ghost" aria-label={`Edit ${r.SchoolName}`} onClick={() => setEditing(r)}><Pencil className="size-3.5" /></Button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}
      {editing && <EditDialog row={editing} types={q.data ? ['school', 'college'] : []} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); qc.invalidateQueries({ queryKey: ['live', 'manage-institute'] }); }} />}
    </div>
  );
}

function EditDialog({ row, types, onClose, onSaved }: { row: InstituteDetail; types: string[]; onClose: () => void; onSaved: () => void }) {
  const [vals, setVals] = React.useState<Record<string, string>>(() => ({ ...Object.fromEntries(TEXT.map((f) => [f.key, String(row[f.key as keyof InstituteDetail] ?? '')])), institute_type: row.institute_type ?? '' }));
  const [errors, setErrors] = React.useState<Record<string, string>>({});
  const [saving, setSaving] = React.useState(false);
  const set = (k: string, v: string) => setVals((s) => ({ ...s, [k]: v }));
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const bad: Record<string, string> = {};
    for (const f of TEXT) if (f.required && !vals[f.key].trim()) bad[f.key] = `${f.label} is required.`;
    if (vals.Email.trim() && !/^\S+@\S+\.\S+$/.test(vals.Email.trim())) bad.Email = 'Enter a valid email address.';
    if (vals.FeeEmail.trim() && !/^\S+@\S+\.\S+$/.test(vals.FeeEmail.trim())) bad.FeeEmail = 'Enter a valid email address.';
    if (vals.cheque_return_charges.trim() && !Number.isFinite(Number(vals.cheque_return_charges))) bad.cheque_return_charges = 'Enter an amount.';
    setErrors(bad);
    if (Object.keys(bad).length) return;
    setSaving(true);
    try { const res = await saveInstitute(row.id, vals as InstituteBody); toast.success('Saved', res.message); onSaved(); }
    catch (err) {
      if (err instanceof LiveError && err.fields) setErrors(Object.fromEntries(Object.entries(err.fields).map(([k, v]) => [k, v[0]])));
      toast.error('Not saved', (err as Error).message);
    } finally { setSaving(false); }
  };
  return (
    <FormDialog open size="lg" title={`Edit ${row.SchoolName}`} onClose={onClose} onSubmit={submit} saving={saving}>
      <div className="grid gap-3 sm:grid-cols-2">
        {TEXT.map((f) => (
          <div key={f.key} className={f.wide ? 'sm:col-span-2' : ''}>
            <Field label={f.label} required={f.required} error={errors[f.key]}>{(a) => <Input {...a} value={vals[f.key]} onChange={(e) => set(f.key, e.target.value)} />}</Field>
          </div>
        ))}
        <Field label="Institute type" error={errors.institute_type}>{(a) => <Select id={a.id} value={vals.institute_type || '__none'} onValueChange={(v) => set('institute_type', v === '__none' ? '' : v)} options={[{ value: '__none', label: 'Not set' }, ...types.map((t) => ({ value: t, label: t.charAt(0).toUpperCase() + t.slice(1) }))]} />}</Field>
      </div>
    </FormDialog>
  );
}
