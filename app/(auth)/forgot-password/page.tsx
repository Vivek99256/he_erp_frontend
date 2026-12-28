'use client';
import * as React from 'react';
import { motion } from 'framer-motion';
import { User } from 'lucide-react';
import { AuthDone, AuthError, AuthShell, BackToLogin, PillField, authCall, item, pill, submitClass } from '@/components/auth/auth-shell';
import { Button } from '@/components/ui/button';

/** Ask for a link to set a new password. The answer is the same whether or not the account exists. */
export default function ForgotPasswordPage() {
  const [login, setLogin] = React.useState('');
  const [error, setError] = React.useState('');
  const [sent, setSent] = React.useState('');
  const [busy, setBusy] = React.useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!login.trim()) { setError('Enter your e-mail or user name'); return; }
    setBusy(true); setError('');
    const res = await authCall('forgot-password', { login: login.trim() });
    setBusy(false);
    if (res.ok) setSent(res.message); else setError(res.message);
  };

  return (
    <AuthShell title="Forgot password" subtitle="We will e-mail you a link to set a new one.">
      {sent ? (
        <motion.div variants={item} className="mt-7 space-y-4">
          <AuthDone title="Check your e-mail"><p>{sent}</p><p className="mt-2">Nothing after a few minutes? Look in the spam folder, or ask your administrator which e-mail your account has.</p></AuthDone>
          <Button type="button" variant="outline" className={submitClass} onClick={() => setSent('')}>Send again</Button>
        </motion.div>
      ) : (
        <form noValidate onSubmit={submit} className="mt-7 space-y-4">
          <AuthError>{error}</AuthError>
          <PillField id="login" label="E-mail or user name" icon={User}>
            <input id="login" autoComplete="username" autoFocus maxLength={190} placeholder="Enter your e-mail or user name" className={pill} value={login} onChange={(e) => setLogin(e.target.value)} />
          </PillField>
          <motion.div variants={item}><Button type="submit" size="lg" className={submitClass} loading={busy}>Send reset link</Button></motion.div>
        </form>
      )}
      <BackToLogin />
    </AuthShell>
  );
}
