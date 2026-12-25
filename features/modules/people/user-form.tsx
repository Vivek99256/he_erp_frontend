'use client';
import * as React from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
import { Field } from '@/components/ui/field';
import { Input, PasswordInput } from '@/components/ui/input';
import { DatePicker, TimePicker } from '@/components/ui/pickers';
import { Select } from '@/components/ui/select';
import { ErrorState } from '@/components/ui/states';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { CheckList } from '@/features/exam/common';
import { Loading } from '@/features/finance/deposit/common';
import { IMG_TYPES, UploadField, type Pending } from '@/features/office/common';
import { createUser, fetchUser, fetchUserPhoto, resetUserPassword, updateUser, type UserDetail, type UserLookups, type UserValues } from '@/services/people-users';
import { toast } from '@/stores/toast-store';
import { fieldErrors } from './common';
import { DocumentsPanel, RecordPanel } from './user-records';

const DAYS = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'];
const NONE = '__none';
const ZERO_IS_UNSET = ['name_suffix', 'gender', 'marital_status', 'category', 'religion', 'bloodgroup', 'jobtitle_id', 'department_id', 'employee_id', 'total_lecture', 'supervisor_opt', 'reporting_method', 'transfer_type'];
const yesNo = [{ value: 'Yes', label: 'Yes' }, { value: 'No', label: 'No' }];
const list = (...v: string[]) => v.map((x) => ({ value: x, label: x }));

export function UserForm({ id, lookups, onBack, onCreated, onSaved }: { id: number | null; lookups: UserLookups; onBack: () => void; onCreated: (id: number) => void; onSaved: () => void }) {
  const q = useQuery({ queryKey: ['live', 'people-user', id], queryFn: () => fetchUser(id as number), enabled: id !== null, staleTime: 0, retry: false });
  const back = <Button variant="ghost" size="sm" onClick={onBack}><ArrowLeft className="size-3.5" />All users</Button>;

  if (id === null) return <div className="space-y-4">{back}<h2 className="text-section text-navy">Add user</h2><ProfileForm user={null} lookups={lookups} onCreated={onCreated} onSaved={onSaved} /></div>;
  if (q.error) return <div className="space-y-4">{back}<ErrorState description={(q.error as Error).message} onRetry={() => q.refetch()} /></div>;
  if (!q.data) return <div className="space-y-4">{back}<Card><Loading /></Card></div>;
  const u = q.data;

  return (
    <div className="space-y-4">
      {back}
      <div><h2 className="text-section text-navy">{u.name}</h2><p className="text-sm text-text-secondary">{u.profile}{u.self ? ' · your own record' : ''}</p></div>
      <Tabs defaultValue="profile">
        <TabsList className="max-w-full flex-wrap">
          <TabsTrigger value="profile">Profile</TabsTrigger>
          {lookups.record_types.map((t) => <TabsTrigger key={t.key} value={t.key}>{t.label}</TabsTrigger>)}
          <TabsTrigger value="documents">Documents</TabsTrigger>
          {u.can.password && <TabsTrigger value="password">Password</TabsTrigger>}
        </TabsList>
        <TabsContent value="profile"><ProfileForm user={u} lookups={lookups} onCreated={onCreated} onSaved={() => { onSaved(); q.refetch(); }} /></TabsContent>
        {lookups.record_types.map((t) => (
          <TabsContent key={t.key} value={t.key}><RecordPanel userId={u.id} type={t} rows={u.records[t.key] ?? []} editable={t.key !== 'salary' || u.can.full} /></TabsContent>
        ))}
        <TabsContent value="documents"><DocumentsPanel user={u} types={lookups.document_types} /></TabsContent>
        {u.can.password && <TabsContent value="password"><PasswordPanel user={u} /></TabsContent>}
      </Tabs>
    </div>
  );
}

function initial(user: UserDetail | null, lookups: UserLookups): UserValues {
  if (!user) return { status: '1', join_year: String(new Date().getFullYear()), employee_no: lookups.next_employee_no ?? '' };
  const v: UserValues = { ...user.values };
  // the old forms stored 0 for "nothing chosen"
  ZERO_IS_UNSET.forEach((k) => { if (v[k] === '0') v[k] = null; });
  return v;
}

function Section({ title, note, disabled, children }: { title: string; note?: string; disabled?: boolean; children: React.ReactNode }) {
  return (
    <Card className="p-4">
      <h3 className="text-card-title text-navy">{title}</h3>
      {note && <p className="text-support text-text-secondary">{note}</p>}
      <fieldset disabled={disabled} className="mt-3 grid min-w-0 gap-3 sm:grid-cols-2 lg:grid-cols-4">{children}</fieldset>
    </Card>
  );
}

function ProfileForm({ user, lookups, onCreated, onSaved }: { user: UserDetail | null; lookups: UserLookups; onCreated: (id: number) => void; onSaved: () => void }) {
  const start = React.useMemo(() => initial(user, lookups), [user, lookups]);
  const [v, setV] = React.useState<UserValues>(start);
  const [password, setPassword] = React.useState('');
  const [photo, setPhoto] = React.useState<Pending>(null);
  const [errors, setErrors] = React.useState<Record<string, string>>({});
  const [saving, setSaving] = React.useState(false);
  React.useEffect(() => { setV(start); setPhoto(null); }, [start]);
  const stored = useQuery({ queryKey: ['live', 'people-user-photo', user?.id], queryFn: () => fetchUserPhoto(user!.id), enabled: !!user?.has_photo, retry: false });

  const can = user?.can ?? { personal: true, login: true, full: true, account: true, password: true };
  const get = (k: string) => String(v[k] ?? '');
  const set = (k: string, x: string | boolean) => setV((s) => ({ ...s, [k]: x }));

  const text = (k: string, label: string, max: number, opts: { required?: boolean; type?: string; disabled?: boolean } = {}) => (
    <Field label={label} required={opts.required} error={errors[k]}>{(a) => <Input {...a} type={opts.type ?? 'text'} maxLength={max} disabled={opts.disabled} autoComplete="off" value={get(k)} onChange={(e) => set(k, e.target.value)} />}</Field>
  );
  const pick = (k: string, label: string, options: { value: string; label: string }[], required = false, disabled = false) => {
    const value = get(k);
    const known = !value || options.some((o) => o.value === value);
    return (
      <Field label={label} required={required} error={errors[k]}>
        {(a) => <Select {...a} disabled={disabled} value={value} placeholder={required ? 'Choose' : 'Not set'} onValueChange={(x) => set(k, x === NONE ? '' : x)}
          options={[...(required ? [] : [{ value: NONE, label: 'Not set' }]), ...options, ...(known ? [] : [{ value, label: `Current value (${value})` }])]} />}
      </Field>
    );
  };
  const ref = (items: { id: number; name: string }[]) => items.map((x) => ({ value: String(x.id), label: x.name }));
  const date = (k: string, label: string) => (
    <Field label={label} error={errors[k]}>{(a) => <DatePicker id={a.id} value={get(k)} onValueChange={(x) => set(k, x)} aria-invalid={a['aria-invalid']} aria-describedby={a['aria-describedby']} />}</Field>
  );
  // the tick boxes' hidden form inputs are absolutely placed: without a positioned, clipped parent they stretch the page
  const many = (k: string, label: string, items: { id: number; name: string }[]) => (
    <div className="relative overflow-hidden sm:col-span-2"><CheckList label={label} items={items} selected={get(k).split(',').map(Number).filter(Boolean)} onChange={(ids) => set(k, ids.join(','))} /></div>
  );

  const profileOptions = ref(lookups.profiles);
  if (user && !profileOptions.some((o) => o.value === get('user_profile_id'))) profileOptions.push({ value: get('user_profile_id'), label: user.profile ?? 'Current profile' });

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const bad: Record<string, string> = {};
    if (!user) {
      ([['first_name', 'First name'], ['last_name', 'Last name'], ['user_name', 'User name'], ['email', 'Email'], ['mobile', 'Mobile'], ['join_year', 'Join year']] as const)
        .forEach(([k, label]) => { if (!get(k).trim()) bad[k] = `${label} is required.`; });
      if (!get('user_profile_id')) bad.user_profile_id = 'Choose the user profile.';
      if (password.length < 8 || !/[A-Za-z]/.test(password) || !/\d/.test(password)) bad.password = 'Use 8 or more characters with at least one letter and one number.';
    }
    if (photo && photo !== 'remove' && !photo.content) bad.photo = 'The photo is still being read. Try again.';
    setErrors(bad);
    if (Object.keys(bad).length) { toast.error('Not saved', 'Check the highlighted fields.'); return; }

    // only what was changed is sent, so untouched old values are never rewritten
    const body: Record<string, unknown> = {};
    Object.entries(v).forEach(([k, x]) => {
      if (user && String(x ?? '') === String(start[k] ?? '')) return;
      body[k] = k === 'subject_ids' || k === 'allocated_standards' ? String(x ?? '').split(',').map(Number).filter(Boolean) : x ?? '';
    });
    if (!user) body.password = password;
    if (photo && photo !== 'remove') body.photo = { file_name: photo.name, content: photo.content };
    if (user && Object.keys(body).length === 0) { toast.success('Nothing to save', 'No field was changed.'); return; }
    setSaving(true);
    try {
      if (user) { toast.success('Saved', (await updateUser(user.id, body)).message); onSaved(); } else {
        const res = await createUser(body);
        toast.success('User created', res.message);
        onCreated(res.data.id);
      }
    } catch (err) {
      setErrors(fieldErrors(err));
      toast.error('Not saved', (err as Error).message);
    } finally { setSaving(false); }
  };

  return (
    <form onSubmit={submit} className="space-y-4" noValidate>
      <Section title="Sign in and profile" note={user ? (can.login ? undefined : 'User name and email are changed by an administrator.') : 'The user signs in with the user name or email and this password.'}>
        {pick('user_profile_id', 'User profile', profileOptions, true, !can.account)}
        {text('user_name', 'User name', 100, { required: true, disabled: !can.login })}
        {text('email', 'Email', 100, { required: true, type: 'email', disabled: !can.login })}
        {!user ? <Field label="Password" required error={errors.password}>{(a) => <PasswordInput {...a} maxLength={72} autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} />}</Field>
          : pick('status', 'Status', [{ value: '1', label: 'Active' }, { value: '0', label: 'Inactive' }], true, !can.account)}
      </Section>

      <Section title="Personal">
        {pick('name_suffix', 'Title', list('Mr.', 'Mrs.', 'Miss.', 'Dr.'))}
        {text('first_name', 'First name', 100, { required: true })}
        {text('middle_name', 'Middle name', 100)}
        {text('last_name', 'Last name', 100, { required: true })}
        {text('mobile', 'Mobile', 50, { required: true })}
        {pick('gender', 'Gender', [{ value: 'M', label: 'Male' }, { value: 'F', label: 'Female' }])}
        {date('birthdate', 'Birth date')}
        {pick('marital_status', 'Married', yesNo)}
        {pick('category', 'Category', ref(lookups.categories))}
        {pick('religion', 'Religion', ref(lookups.religions))}
        {pick('bloodgroup', 'Blood group', ref(lookups.blood_groups))}
        {text('aadhar_card', 'Aadhaar number', 50)}
        {text('pan_card', 'PAN', 50)}
        {text('epfo_uan_no', 'EPFO UAN', 20)}
        <div className="sm:col-span-2">{text('address', 'Address', 255)}</div>
        {text('city', 'City', 100)}
        {text('state', 'State', 100)}
        {text('pincode', 'Pincode', 50)}
        <Field label="Photo" error={errors.photo}>{() => (
          <div className="space-y-2">
            {stored.data && <img src={stored.data} alt={`Photo of ${user?.name}`} className="theme-paper h-24 w-20 rounded-control border border-border bg-white object-cover" />}
            <UploadField label="" helper="JPG or PNG, up to 2 MB." types={IMG_TYPES} maxBytes={2 * 1048576} stored={false} value={photo} onChange={setPhoto} onError={(m) => setErrors((s) => { const n = { ...s }; if (m) n.photo = m; else delete n.photo; return n; })} />
          </div>
        )}</Field>
        {many('subject_ids', 'Subjects', lookups.subjects)}
        {many('allocated_standards', 'Allocated semesters', lookups.standards)}
      </Section>

      <Section title="Employment" disabled={!can.full} note={can.full ? undefined : 'Kept by the office; you can look but not change.'}>
        {text('join_year', 'Join year', 4, { required: true })}
        {text('employee_no', 'Employee ID', 20)}
        {pick('jobtitle_id', 'Job title', ref(lookups.job_titles), false, !can.full)}
        {pick('department_id', 'Department', ref(lookups.departments), false, !can.full)}
        {date('joined_date', 'Joining date')}
        {date('probation_period_from', 'Probation from')}
        {date('probation_period_to', 'Probation to')}
        {text('total_lecture', 'Total lectures', 4)}
        {pick('supervisor_opt', 'Supervisor / subordinate', list('Supervisor', 'Subordinate'), false, !can.full)}
        {pick('employee_id', 'Reports to', ref(lookups.employees), false, !can.full)}
        {pick('reporting_method', 'Reporting method', list('Direct', 'Indirect'), false, !can.full)}
        {text('openingleave', 'Opening leave', 4)}
        {text('CL_opening_leave', 'CL opening leave', 4)}
        {date('notice_fromdate', 'Notice from')}
        {date('notice_todate', 'Notice to')}
        {text('noticereason', 'Notice reason', 1000)}
        {date('terminated_date', 'Terminated date')}
        {text('termination_reason', 'Termination reason', 1000)}
        {date('relieving_date', 'Relieving date')}
        {text('relieving_reason', 'Relieving reason', 1000)}
      </Section>

      <Section title="Bank" disabled={!can.full}>
        {text('bank_name', 'Bank name', 191)}
        {text('branch_name', 'Branch', 191)}
        {text('account_no', 'Account number', 18)}
        {text('ifsc_code', 'IFSC', 191)}
        {text('amount', 'Amount', 9)}
        {pick('transfer_type', 'Transfer type', list('Direct', 'Indirect'), false, !can.full)}
      </Section>

      <Card className="p-4">
        <h3 className="text-card-title text-navy">Working days and timings</h3>
        <fieldset disabled={!can.full} className="mt-3 min-w-0 space-y-2">
          {DAYS.map((d) => {
            const name = d.charAt(0).toUpperCase() + d.slice(1);
            return (
              <div key={d} className="grid grid-cols-[8rem_minmax(0,11rem)_minmax(0,11rem)] items-center gap-3">
                <label className="flex items-center gap-2 text-sm"><Checkbox checked={v[d] === true} disabled={!can.full} onCheckedChange={(c) => set(d, c === true)} />{name}</label>
                <TimePicker aria-label={`${name} from`} placeholder="From" disabled={!can.full || v[d] !== true} value={get(`${d}_in_date`)} onValueChange={(x) => set(`${d}_in_date`, x)} />
                <TimePicker aria-label={`${name} to`} placeholder="To" disabled={!can.full || v[d] !== true} value={get(`${d}_out_date`)} onValueChange={(x) => set(`${d}_out_date`, x)} />
              </div>
            );
          })}
        </fieldset>
        {Object.entries(errors).filter(([k]) => k.endsWith('_date') && DAYS.some((d) => k.startsWith(d))).map(([k, m]) => <p key={k} role="alert" className="mt-2 text-support text-danger-fg">{m}</p>)}
      </Card>

      <div className="flex justify-end"><Button type="submit" loading={saving}>{user ? 'Save changes' : 'Create user'}</Button></div>
    </form>
  );
}

function PasswordPanel({ user }: { user: UserDetail }) {
  const qc = useQueryClient();
  const [p, setP] = React.useState('');
  const [again, setAgain] = React.useState('');
  const [errors, setErrors] = React.useState<Record<string, string>>({});
  const [saving, setSaving] = React.useState(false);
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const bad: Record<string, string> = {};
    if (p.length < 8 || !/[A-Za-z]/.test(p) || !/\d/.test(p)) bad.password = 'Use 8 or more characters with at least one letter and one number.';
    if (again !== p) bad.again = 'The two passwords are not the same.';
    setErrors(bad);
    if (Object.keys(bad).length) return;
    setSaving(true);
    try {
      toast.success('Password reset', (await resetUserPassword(user.id, p)).message);
      setP(''); setAgain('');
      qc.invalidateQueries({ queryKey: ['live', 'people-user', user.id] });
    } catch (err) { setErrors(fieldErrors(err)); toast.error('Not reset', (err as Error).message); } finally { setSaving(false); }
  };
  return (
    <Card className="max-w-md p-4">
      <form onSubmit={submit} className="space-y-3" noValidate>
        <p className="text-sm text-text-secondary">Sets a new password for {user.name}. The current password is never shown.</p>
        <Field label="New password" required error={errors.password}>{(a) => <PasswordInput {...a} maxLength={72} autoComplete="new-password" value={p} onChange={(e) => setP(e.target.value)} />}</Field>
        <Field label="Repeat new password" required error={errors.again}>{(a) => <PasswordInput {...a} maxLength={72} autoComplete="new-password" value={again} onChange={(e) => setAgain(e.target.value)} />}</Field>
        <div className="flex justify-end"><Button type="submit" loading={saving}>Reset password</Button></div>
      </form>
    </Card>
  );
}
