'use client';
import * as React from 'react';
import Link from 'next/link';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useRouter } from 'next/navigation';
import { motion } from 'framer-motion';
import { User } from 'lucide-react';
import { AuthError, AuthShell, PasswordPill, PillField, authLink, item, pill, submitClass } from '@/components/auth/auth-shell';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { toast } from '@/stores/toast-store';

const schema = z.object({ username: z.string().min(1, 'Enter your username or email'), password: z.string().min(1, 'Enter your password') });
type Values = z.infer<typeof schema>;

const HOME = '/overview/dashboard/executive';
/** Where ?next= asks to go, only when that is a page of this app ("/\other.site" also starts with one slash). */
function afterSignIn(): string {
  const next = new URLSearchParams(window.location.search).get('next');
  if (!next?.startsWith('/')) return HOME;
  try {
    const to = new URL(next, window.location.origin);
    return to.origin === window.location.origin && !to.pathname.startsWith('//') ? to.pathname + to.search + to.hash : HOME;
  } catch { return HOME; }
}

/** Sign in: /api/auth/login asks Laravel for a token and keeps it in an httpOnly cookie. */
export default function LoginPage() {
  const router = useRouter(); const [busy, setBusy] = React.useState(false); const [error, setError] = React.useState('');
  const { register, handleSubmit, formState: { errors } } = useForm<Values>({ resolver: zodResolver(schema), defaultValues: { username: '', password: '' } });
  const submit = handleSubmit(async (v) => {
    setBusy(true); setError('');
    const res = await fetch('/api/auth/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(v) }).catch(() => null);
    setBusy(false);
    if (!res) { setError('Cannot reach the server. Check your connection and try again.'); return; }
    if (!res.ok) { const j = await res.json().catch(() => null); setError(j?.message ?? 'Could not sign in. Try again.'); return; }
    const ok = await res.json().catch(() => null);
    toast.success(ok?.message ?? 'Signed in');
    router.push(afterSignIn());
  });

  return (
    <AuthShell title="Login" subtitle="Sign in to manage your institute.">
      <form noValidate onSubmit={submit} className="mt-7 space-y-4">
        <AuthError>{error}</AuthError>
        <PillField id="username" label="Username or email" icon={User} error={errors.username?.message}>
          <input id="username" autoComplete="username" placeholder="Enter your username" aria-invalid={!!errors.username} className={pill} {...register('username')} />
        </PillField>
        <PasswordPill id="password" label="Password" autoComplete="current-password" placeholder="Enter your password" error={errors.password?.message} {...register('password')} />
        <motion.div variants={item} className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2"><Checkbox id="remember" defaultChecked className="border-primary-foreground/60" /><label htmlFor="remember" className="cursor-pointer text-sm">Keep me signed in</label></div>
          <Link href="/forgot-password" className={`text-support ${authLink}`}>Forgot password?</Link>
        </motion.div>
        <motion.div variants={item}><Button type="submit" size="lg" className={submitClass} loading={busy}>Sign in</Button></motion.div>
      </form>
      <motion.p variants={item} className="mt-6 text-center text-support text-primary-foreground/75">Don&apos;t have an account?{' '}<Link href="/signup" className={authLink}>Create account</Link></motion.p>
    </AuthShell>
  );
}
