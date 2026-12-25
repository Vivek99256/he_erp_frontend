'use client';
import * as React from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Field } from '@/components/ui/field';
import { Input, Textarea } from '@/components/ui/input';
import { DatePicker } from '@/components/ui/pickers';
import { Select } from '@/components/ui/select';
import { ErrorState } from '@/components/ui/states';
import { useLive } from '@/hooks/use-live';
import { fetchPbasProfile, savePbasProfile, type PbasProfile, type PbasProfileData } from '@/services/pbas-appraisal';
import { toast } from '@/stores/toast-store';
import { Loading } from '@/features/finance/deposit/common';
import { fieldErrors, LockedNote } from './common';

/** PBAS > Dashboard: the faculty member's own general information, printed at the top of the API form. */
export function PbasProfileScreen() {
  const { ready, institute_id, syear } = useLive();
  const q = useQuery({ queryKey: ['live', 'pbas-profile', institute_id, syear], queryFn: fetchPbasProfile, enabled: ready, staleTime: 0, retry: false });
  if (!ready || q.isLoading) return <Loading />;
  if (q.error || !q.data) return <ErrorState description={(q.error as Error)?.message ?? 'Could not load'} onRetry={() => q.refetch()} />;
  return <ProfileForm key={`${institute_id}-${q.dataUpdatedAt}`} data={q.data} />;
}

const TEXT_KEYS = ['facultyname', 'fathername', 'designation', 'payband', 'email', 'mobile', 'lwp', 'address', 'extraqualification', 'dateofjoining', 'promotiondate'] as const;

function ProfileForm({ data }: { data: PbasProfileData }) {
  const qc = useQueryClient();
  const [v, setV] = React.useState(() => ({
    ...(Object.fromEntries(TEXT_KEYS.map((k) => [k, String(data.profile[k] ?? '')])) as Record<(typeof TEXT_KEYS)[number], string>),
    department_id: data.profile.department_id ? String(data.profile.department_id) : '',
  }));
  const [errors, setErrors] = React.useState<Record<string, string>>({});
  const [saving, setSaving] = React.useState(false);
  const set = (k: keyof typeof v, x: string) => setV((s) => ({ ...s, [k]: x }));

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true); setErrors({});
    try {
      toast.success('Saved', (await savePbasProfile({ ...v, department_id: v.department_id ? Number(v.department_id) : '' })).message);
      qc.invalidateQueries({ queryKey: ['live', 'pbas-profile'] });
    } catch (err) {
      setErrors(fieldErrors(err));
      toast.error('Not saved', (err as Error).message);
    } finally { setSaving(false); }
  };

  const text = (key: keyof PbasProfile & keyof typeof v, label: string, props: React.InputHTMLAttributes<HTMLInputElement> = {}, helper?: string) => (
    <Field label={label} required error={errors[key]} helper={helper}>{(a) => <Input {...a} {...props} disabled={data.locked} value={v[key]} onChange={(e) => set(key, e.target.value)} />}</Field>
  );
  const date = (key: 'dateofjoining' | 'promotiondate', label: string) => (
    <Field label={label} required error={errors[key]}>{(a) => <DatePicker id={a.id} disabled={data.locked} value={v[key]} onValueChange={(x) => set(key, x)} aria-invalid={a['aria-invalid']} aria-describedby={a['aria-describedby']} />}</Field>
  );

  return (
    <div className="mx-auto max-w-4xl space-y-4">
      {data.locked && <LockedNote />}
      <p className="text-sm text-text-secondary">General information of the faculty member. It appears in Part A of your API form.{data.saved ? '' : ' Not saved yet.'}</p>
      <Card className="p-4 sm:p-5">
        <form onSubmit={submit} className="space-y-4" noValidate>
          <div className="grid gap-3 sm:grid-cols-2">
            {text('facultyname', 'Name of faculty (in block letters)', { maxLength: 255 })}
            {text('fathername', "Father's / mother's / husband's name", { maxLength: 255 })}
            <Field label="Department" required error={errors.department_id}>{(a) => <Select {...a} disabled={data.locked} value={v.department_id} placeholder="Choose department" options={data.departments.map((d) => ({ value: String(d.id), label: d.name }))} onValueChange={(x) => set('department_id', x)} />}</Field>
            {text('designation', 'Present designation', { maxLength: 255 })}
            {date('dateofjoining', 'Date of joining')}
            {date('promotiondate', 'Date of last promotion / increment')}
            {text('payband', 'Pay band and AGP', { maxLength: 255 })}
            {text('lwp', 'Leave without pay (days)', { maxLength: 20 }, 'Write 00 if there is none.')}
            {text('email', 'E-mail', { type: 'email', maxLength: 255 })}
            {text('mobile', 'Mobile number', { inputMode: 'tel', maxLength: 20 })}
          </div>
          <Field label="Permanent address" required error={errors.address}>{(a) => <Textarea {...a} rows={2} maxLength={500} disabled={data.locked} value={v.address} onChange={(e) => set('address', e.target.value)} />}</Field>
          <Field label="Additional qualification during the year" required error={errors.extraqualification} helper="Write NIL if there is none.">{(a) => <Textarea {...a} rows={2} maxLength={255} disabled={data.locked} value={v.extraqualification} onChange={(e) => set('extraqualification', e.target.value)} />}</Field>
          <div className="flex justify-end border-t border-border pt-3"><Button type="submit" loading={saving} disabled={data.locked}>{data.saved ? 'Update information' : 'Save information'}</Button></div>
        </form>
      </Card>
    </div>
  );
}
