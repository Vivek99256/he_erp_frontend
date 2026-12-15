'use client';
import * as React from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useRouter } from 'next/navigation';
import { motion, type Variants } from 'framer-motion';
import { AlertCircle, Eye, EyeOff, GraduationCap, Lock, User } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { LoginIllustration } from '@/components/auth/login-illustration';
import { toast } from '@/stores/toast-store';
import { cn } from '@/lib/utils';

const schema = z.object({ username: z.string().min(1, 'Enter your username or email'), password: z.string().min(1, 'Enter your password') });
type Values = z.infer<typeof schema>;

const list: Variants = { hidden: {}, show: { transition: { staggerChildren: 0.08, delayChildren: 0.25 } } };
const item: Variants = { hidden: { opacity: 0, y: 14 }, show: { opacity: 1, y: 0, transition: { duration: 0.45, ease: [0.22, 1, 0.36, 1] } } };

/** Pill input for the navy panel. Colours come from tokens; focus ring is white for contrast on navy. */
const pill = 'h-12 w-full rounded-full border border-primary-foreground/25 bg-surface/10 pl-11 pr-4 text-sm text-primary-foreground placeholder:text-primary-foreground/60 transition-colors duration-btn hover:border-sky focus-visible:border-surface focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-surface aria-[invalid=true]:border-danger';

function Logo({ onNavy }: { onNavy?: boolean }) {
  return (
    <div className="flex items-center gap-3">
      <span className={cn('flex size-11 items-center justify-center rounded-xl', onNavy ? 'bg-surface text-navy' : 'bg-navy text-primary-foreground')}><GraduationCap className="size-6" aria-hidden /></span>
      <span className={cn('font-display text-xl font-bold leading-none', onNavy ? 'text-primary-foreground' : 'text-navy')}>Scholar Clone<span className={cn('block pt-1 text-[11px] font-semibold uppercase tracking-[0.14em]', onNavy ? 'text-sky' : 'text-primary')}>College ERP</span></span>
    </div>
  );
}

/**
 * Sign in. DEMO ONLY: /api/auth/login sets a placeholder cookie. The real flow posts to the Laravel token endpoint
 * (task F1) and the Next route handler stores the returned token in an httpOnly cookie.
 */
export default function LoginPage() {
  const router = useRouter(); const [busy, setBusy] = React.useState(false); const [error, setError] = React.useState(''); const [show, setShow] = React.useState(false);
  const { register, handleSubmit, formState: { errors } } = useForm<Values>({ resolver: zodResolver(schema), defaultValues: { username: '', password: '' } });
  const submit = handleSubmit(async (v) => {
    setBusy(true); setError('');
    const res = await fetch('/api/auth/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(v) });
    setBusy(false);
    if (!res.ok) { const j = await res.json().catch(() => null); setError(j?.message ?? 'Could not sign in. Try again.'); return; }
    const ok = await res.json().catch(() => null);
    toast.success(ok?.message ?? 'Signed in');
    const next = new URLSearchParams(window.location.search).get('next');
    router.push(next && next.startsWith('/') && !next.startsWith('//') ? next : '/overview/dashboard/executive');
  });
  const msg = (m?: string) => m && <p role="alert" className="mt-1.5 flex items-center gap-1.5 text-support font-medium text-primary-foreground"><AlertCircle className="size-3.5 shrink-0" aria-hidden />{m}</p>;

  return (
    <main className="relative flex min-h-screen items-center justify-center overflow-hidden bg-background p-0 sm:p-8">
      {/* decorative flat circles and rings (tokens only, no gradients) */}
      <div aria-hidden className="pointer-events-none absolute inset-0">
        <span className="absolute -left-28 -top-28 size-96 rounded-full bg-primary-soft" />
        <span className="absolute -bottom-40 -right-20 size-[28rem] rounded-full bg-primary-soft" />
        <span className="animate-float absolute left-[8%] top-[62%] size-14 rounded-full border-2 border-sky/50" />
        <span className="animate-float absolute right-[7%] top-[14%] size-20 rounded-full border-2 border-sky/40 [animation-delay:1.5s]" />
        <span className="animate-float absolute left-[20%] top-[8%] size-5 rounded-full bg-sky/50 [animation-delay:0.8s]" />
        <span className="animate-float absolute bottom-[10%] right-[24%] size-8 rounded-full bg-primary/20 [animation-delay:2.2s]" />
      </div>

      <motion.div initial={{ opacity: 0, scale: 0.97, y: 12 }} animate={{ opacity: 1, scale: 1, y: 0 }} transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
        className="relative grid w-full max-w-[1100px] overflow-hidden bg-navy shadow-overlay sm:rounded-dialog lg:min-h-[640px] lg:grid-cols-[1.05fr_1fr] lg:bg-surface">
        {/* curved navy panel (desktop) */}
        <svg aria-hidden viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-y-0 right-0 hidden h-full w-[56%] fill-navy lg:block">
          <path d="M32 0C10 20 36 38 20 58C6 76 22 90 14 100L100 100L100 0Z" />
        </svg>

        {/* left: brand and illustration */}
        <section aria-label="Scholar Clone College ERP" className="relative hidden flex-col justify-between p-10 lg:flex">
          <motion.div initial={{ opacity: 0, x: -12 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.3, duration: 0.5 }}><Logo /></motion.div>
          <motion.div initial={{ opacity: 0, scale: 0.94 }} animate={{ opacity: 1, scale: 1 }} transition={{ delay: 0.35, duration: 0.7, ease: [0.22, 1, 0.36, 1] }} className="mx-auto w-full max-w-[470px]">
            <LoginIllustration className="h-auto w-full" />
          </motion.div>
          <div><p className="font-display text-lg font-bold text-navy">Admissions, fees, exams and campus life in one place.</p><p className="mt-1 text-support text-subtle">&copy; 2026 Scholar Clone College ERP. Design preview with sample data.</p></div>
        </section>

        {/* right: sign-in form on navy */}
        <section className="relative flex items-center px-6 py-12 sm:px-12 lg:pl-24 lg:pr-12">
          <motion.div variants={list} initial="hidden" animate="show" className="w-full max-w-[360px] text-primary-foreground">
            <motion.div variants={item} className="mb-8 lg:hidden"><Logo onNavy /></motion.div>
            <motion.h1 variants={item} className="text-[40px] font-bold leading-[48px] !text-primary-foreground">Login</motion.h1>
            <motion.p variants={item} className="mt-1 text-sm text-primary-foreground/80">Sign in to manage your institute.</motion.p>
            <form noValidate onSubmit={submit} className="mt-7 space-y-4">
              {error && <motion.div variants={item} role="alert" className="flex items-center gap-2 rounded-control bg-surface px-3 py-2 text-sm font-medium text-danger-fg"><AlertCircle className="size-4 shrink-0" aria-hidden />{error}</motion.div>}
              <motion.div variants={item}>
                <label htmlFor="username" className="mb-1.5 block text-sm font-medium">Username or email</label>
                <div className="relative"><User className="pointer-events-none absolute left-4 top-1/2 size-4 -translate-y-1/2 text-primary-foreground/70" aria-hidden />
                  <input id="username" autoComplete="username" placeholder="Enter your username" aria-invalid={!!errors.username} className={pill} {...register('username')} /></div>
                {msg(errors.username?.message)}
              </motion.div>
              <motion.div variants={item}>
                <label htmlFor="password" className="mb-1.5 block text-sm font-medium">Password</label>
                <div className="relative"><Lock className="pointer-events-none absolute left-4 top-1/2 size-4 -translate-y-1/2 text-primary-foreground/70" aria-hidden />
                  <input id="password" type={show ? 'text' : 'password'} autoComplete="current-password" placeholder="Enter your password" aria-invalid={!!errors.password} className={cn(pill, 'pr-12')} {...register('password')} />
                  <button type="button" onClick={() => setShow((s) => !s)} aria-label={show ? 'Hide password' : 'Show password'} aria-pressed={show} className="absolute right-2 top-1/2 flex size-8 -translate-y-1/2 items-center justify-center rounded-full text-primary-foreground/80 hover:bg-surface/15 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-surface">{show ? <EyeOff className="size-4" /> : <Eye className="size-4" />}</button></div>
                {msg(errors.password?.message)}
              </motion.div>
              <motion.div variants={item} className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2"><Checkbox id="remember" defaultChecked className="border-primary-foreground/60" /><label htmlFor="remember" className="cursor-pointer text-sm">Keep me signed in</label></div>
                <button type="button" className="text-support font-medium text-sky underline-offset-2 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-surface" onClick={() => toast.info('Password reset is not designed yet', 'It needs a Laravel endpoint first')}>Forgot password?</button>
              </motion.div>
              <motion.div variants={item}><Button type="submit" size="lg" className="h-12 w-full rounded-full ring-offset-navy" loading={busy}>Sign in</Button></motion.div>
            </form>
            <motion.p variants={item} className="mt-6 text-center text-support text-primary-foreground/75">Don&apos;t have an account?{' '}<button type="button" className="font-semibold text-sky underline-offset-2 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-surface" onClick={() => toast.info('Account creation is not available yet', 'It needs a Laravel sign-up endpoint first')}>Create account</button></motion.p>
          </motion.div>
        </section>
      </motion.div>
    </main>
  );
}
