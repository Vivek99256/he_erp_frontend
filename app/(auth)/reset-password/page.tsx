'use client';
import * as React from 'react';
import Link from 'next/link';
import { motion } from 'framer-motion';
import { AuthDone, AuthError, AuthShell, BackToLogin, PasswordPill, authCall, authLink, item, submitClass } from '@/components/auth/auth-shell';
import { Button } from '@/components/ui/button';

/** The page an e-mailed link opens: /reset-password?uid=..&token=.. */
export default function ResetPasswordPage() {
  const [link, setLink] = React.useState<{ uid: string; token: string } | null>(null);
  const [who, setWho] = React.useState<{ user_name: string } | null>(null);
  const [dead, setDead] = React.useState('');
  const [unchecked, setUnchecked] = React.useState(''); // the check itself failed: the link may well be good
  const [password, setPassword] = React.useState('');
  const [again, setAgain] = React.useState('');
  const [errors, setErrors] = React.useState<Record<string, string>>({});
  const [error, setError] = React.useState('');
  const [done, setDone] = React.useState('');
  const [busy, setBusy] = React.useState(false);

  const check = React.useCallback((found: { uid: string; token: string }) => {
    setUnchecked('');
    authCall('reset-check', found).then((res) => {
      if (res.ok) setWho({ user_name: res.data?.user_name ?? '' });
      else if (res.status === 410) setDead(res.message);
      else setUnchecked(res.message);
    });
  }, []);

  React.useEffect(() => {
    const q = new URLSearchParams(window.location.search);
    const found = { uid: q.get('uid') ?? '', token: q.get('token') ?? '' };
    setLink(found);
    check(found);
  }, [check]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const bad: Record<string, string> = {};
    if (password.length < 8) bad.password = 'Use at least 8 characters';
    else if (!/[A-Za-z]/.test(password) || !/\d/.test(password)) bad.password = 'Use at least one letter and one number';
    if (again !== password) bad.password_confirmation = 'The two passwords do not match';
    setErrors(bad); setError('');
    if (Object.keys(bad).length) return;
    setBusy(true);
    const res = await authCall('reset-password', { ...link, password, password_confirmation: again });
    setBusy(false);
    if (res.ok) { setDone(res.message); return; }
    if (res.status === 410) { setDead(res.message); return; }
    setErrors(res.fields);
    if (!Object.keys(res.fields).length) setError(res.message);
  };

  return (
    <AuthShell title="New password" subtitle={who ? `For the account ${who.user_name}` : 'Choose a password only you know.'}>
      {done ? (
        <motion.div variants={item} className="mt-7 space-y-4">
          <AuthDone title="Password saved"><p>{done}</p></AuthDone>
          <Button asChild size="lg" className={submitClass}><Link href="/login">Sign in</Link></Button>
        </motion.div>
      ) : dead ? (
        <motion.div variants={item} className="mt-7 space-y-4">
          <AuthError>{dead}</AuthError>
          <p className="text-sm"><Link href="/forgot-password" className={authLink}>Ask for a new link</Link></p>
        </motion.div>
      ) : unchecked ? (
        <motion.div variants={item} className="mt-7 space-y-4">
          <AuthError>{unchecked}</AuthError>
          <Button type="button" size="lg" className={submitClass} onClick={() => link && check(link)}>Try again</Button>
        </motion.div>
      ) : !who ? (
        <p role="status" className="mt-7 text-sm text-primary-foreground/80">Checking your link...</p>
      ) : (
        <form noValidate onSubmit={submit} className="mt-7 space-y-4">
          <AuthError>{error}</AuthError>
          {/* lets the browser's password manager save the password under the right name */}
          <input type="text" name="username" autoComplete="username" value={who.user_name} readOnly hidden />
          <PasswordPill id="password" label="New password" autoComplete="new-password" autoFocus maxLength={72} placeholder="At least 8, with a letter and a number" error={errors.password} value={password} onChange={(e) => setPassword(e.target.value)} />
          <PasswordPill id="password_confirmation" label="Type it again" autoComplete="new-password" maxLength={72} placeholder="The same password" error={errors.password_confirmation} value={again} onChange={(e) => setAgain(e.target.value)} />
          <motion.div variants={item}><Button type="submit" size="lg" className={submitClass} loading={busy}>Save password</Button></motion.div>
        </form>
      )}
      {!done && <BackToLogin />}
    </AuthShell>
  );
}
