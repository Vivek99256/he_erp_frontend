'use client';
import * as React from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { KeyRound } from 'lucide-react';
import { ChangePasswordDialog } from '@/components/layout/change-password-dialog';
import { Avatar } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Field } from '@/components/ui/field';
import { Input, Textarea } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { ErrorState } from '@/components/ui/states';
import { LiveError, liveGet, livePut } from '@/lib/api/live';
import { fmtDate } from '@/lib/mock/gen';
import { toast } from '@/stores/toast-store';

/** Account menu > My profile: who you are (kept by the administrator) and your own contact details. */

interface Profile {
  name: string; user_name: string; role: string | null; institute: string | null; employee_no: string | null; department: string | null; job_title: string | null; joined_date: string | null;
  email: string; mobile: string; gender: string; birthdate: string | null; address: string; city: string; state: string; pincode: string;
}
const EDITABLE = ['email', 'mobile', 'gender', 'birthdate', 'address', 'city', 'state', 'pincode'] as const;
type Form = Record<(typeof EDITABLE)[number], string>;
const toForm = (p: Profile) => Object.fromEntries(EDITABLE.map((k) => [k, p[k] ?? ''])) as Form;

function Details({ profile }: { profile: Profile }) {
  const qc = useQueryClient();
  const [form, setForm] = React.useState<Form>(() => toForm(profile));
  const [errors, setErrors] = React.useState<Record<string, string>>({});
  const [saving, setSaving] = React.useState(false);
  const changed = EDITABLE.some((k) => form[k] !== (profile[k] ?? ''));
  const set = (k: keyof Form) => (v: string) => { setForm((f) => ({ ...f, [k]: v })); setErrors((e) => ({ ...e, [k]: '' })); };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const bad: Record<string, string> = {};
    if (!/^[^@\s]+@[^@\s]+$/.test(form.email.trim())) bad.email = 'Enter a valid e-mail.';
    if (!/^\+?[0-9 -]{7,15}$/.test(form.mobile.trim())) bad.mobile = 'Enter a valid mobile number.';
    setErrors(bad);
    if (Object.keys(bad).length) return;
    setSaving(true);
    try {
      const res = await livePut<{ message: string }>('account/profile', form);
      toast.success('Saved', res.message);
      await qc.invalidateQueries({ queryKey: ['live', 'my-profile'] });
      qc.invalidateQueries({ queryKey: ['session'] });
    } catch (err) {
      if (err instanceof LiveError && err.fields) setErrors(Object.fromEntries(Object.entries(err.fields).map(([k, v]) => [k, v[0]])));
      toast.error('Not saved', (err as Error).message);
    } finally { setSaving(false); }
  };

  return (
    <Card className="p-5">
      <h2 className="text-card-title text-navy">Contact details</h2>
      <form onSubmit={submit} noValidate className="mt-4 space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="E-mail" required error={errors.email}>{(a) => <Input {...a} type="email" autoComplete="email" maxLength={100} value={form.email} onChange={(e) => set('email')(e.target.value)} />}</Field>
          <Field label="Mobile" required error={errors.mobile}>{(a) => <Input {...a} type="tel" autoComplete="tel" maxLength={15} value={form.mobile} onChange={(e) => set('mobile')(e.target.value)} />}</Field>
          <Field label="Gender" error={errors.gender}>{(a) => <Select {...a} value={form.gender || undefined} placeholder="Choose" onValueChange={set('gender')} options={[{ value: 'M', label: 'Male' }, { value: 'F', label: 'Female' }]} />}</Field>
          <Field label="Date of birth" error={errors.birthdate}>{(a) => <Input {...a} type="date" value={form.birthdate} onChange={(e) => set('birthdate')(e.target.value)} />}</Field>
          <Field label="Address" error={errors.address} className="sm:col-span-2">{(a) => <Textarea {...a} rows={2} maxLength={255} value={form.address} onChange={(e) => set('address')(e.target.value)} />}</Field>
          <Field label="City" error={errors.city}>{(a) => <Input {...a} maxLength={100} value={form.city} onChange={(e) => set('city')(e.target.value)} />}</Field>
          <Field label="State" error={errors.state}>{(a) => <Input {...a} maxLength={100} value={form.state} onChange={(e) => set('state')(e.target.value)} />}</Field>
          <Field label="Pincode" error={errors.pincode}>{(a) => <Input {...a} inputMode="numeric" maxLength={10} value={form.pincode} onChange={(e) => set('pincode')(e.target.value)} />}</Field>
        </div>
        <div className="flex justify-end gap-2 border-t border-border pt-3">
          <Button type="button" variant="outline" disabled={!changed} onClick={() => { setForm(toForm(profile)); setErrors({}); }}>Reset</Button>
          <Button type="submit" loading={saving} disabled={!changed}>Save changes</Button>
        </div>
      </form>
    </Card>
  );
}

export function ProfileScreen() {
  const q = useQuery({ queryKey: ['live', 'my-profile'], queryFn: () => liveGet<{ data: Profile }>('account/profile').then((r) => r.data) });
  const [password, setPassword] = React.useState(false);

  if (q.isLoading) return <Skeleton className="h-96" />;
  if (q.error || !q.data) return <Card><ErrorState description={(q.error as Error | null)?.message ?? 'Could not load your profile.'} onRetry={() => q.refetch()} /></Card>;
  const p = q.data;
  const facts: [string, string | null][] = [
    ['User name', p.user_name], ['Institute', p.institute], ['Employee number', p.employee_no], ['Department', p.department], ['Job title', p.job_title],
    ['Joined on', p.joined_date ? fmtDate(p.joined_date) : null],
  ];

  return (
    <div className="grid items-start gap-4 lg:grid-cols-[20rem_minmax(0,1fr)]">
      <Card className="p-5">
        <div className="flex flex-col items-center text-center">
          <Avatar name={p.name} size="lg" />
          <p className="mt-3 font-display text-lg font-bold text-navy">{p.name}</p>
          {p.role && <p className="text-sm text-text-secondary">{p.role}</p>}
        </div>
        <dl className="mt-4 space-y-2.5 border-t border-border pt-4">
          {facts.filter(([, v]) => v).map(([label, value]) => (
            <div key={label} className="flex justify-between gap-3 text-sm"><dt className="text-text-secondary">{label}</dt><dd className="text-right font-medium text-foreground">{value}</dd></div>
          ))}
        </dl>
        <Button variant="outline" className="mt-4 w-full" onClick={() => setPassword(true)}><KeyRound aria-hidden />Change password</Button>
      </Card>
      <Details profile={p} />
      <ChangePasswordDialog open={password} onClose={() => setPassword(false)} />
    </div>
  );
}
