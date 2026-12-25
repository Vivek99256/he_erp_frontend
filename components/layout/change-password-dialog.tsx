'use client';
import * as React from 'react';
import { Field } from '@/components/ui/field';
import { PasswordInput } from '@/components/ui/input';
import { FormDialog } from '@/features/exam/common';
import { livePost } from '@/lib/api/live';
import { toast } from '@/stores/toast-store';

/** Change the signed-in user's own password (account menu). */
export function ChangePasswordDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [current, setCurrent] = React.useState('');
  const [next, setNext] = React.useState('');
  const [again, setAgain] = React.useState('');
  const [saving, setSaving] = React.useState(false);
  const [errors, setErrors] = React.useState<Record<string, string>>({});

  React.useEffect(() => { if (open) { setCurrent(''); setNext(''); setAgain(''); setErrors({}); } }, [open]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const bad: Record<string, string> = {};
    if (!current) bad.current = 'Enter your current password.';
    if (next.length < 8) bad.next = 'Use at least 8 characters.';
    else if (!/[A-Za-z]/.test(next) || !/\d/.test(next)) bad.next = 'Use at least one letter and one number.';
    if (again !== next) bad.again = 'The two passwords do not match.';
    setErrors(bad);
    if (Object.keys(bad).length) return;
    setSaving(true);
    try {
      const res = await livePost<{ message: string }>('account/password', { current_password: current, new_password: next });
      toast.success('Password changed', res.message);
      onClose();
    } catch (err) {
      toast.error('Password not changed', (err as Error).message);
    } finally { setSaving(false); }
  };

  return (
    <FormDialog open={open} title="Change password" onClose={onClose} onSubmit={submit} saving={saving}>
      <Field label="Current password" required error={errors.current}>{(a) => <PasswordInput {...a} autoComplete="current-password" value={current} onChange={(e) => setCurrent(e.target.value)} />}</Field>
      <Field label="New password" required error={errors.next} helper="At least 8 characters, with a letter and a number">{(a) => <PasswordInput {...a} autoComplete="new-password" value={next} onChange={(e) => setNext(e.target.value)} />}</Field>
      <Field label="New password again" required error={errors.again}>{(a) => <PasswordInput {...a} autoComplete="new-password" value={again} onChange={(e) => setAgain(e.target.value)} />}</Field>
    </FormDialog>
  );
}
