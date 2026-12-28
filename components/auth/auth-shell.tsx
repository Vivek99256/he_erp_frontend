'use client';
import * as React from 'react';
import Link from 'next/link';
import { motion, type Variants } from 'framer-motion';
import { AlertCircle, CheckCircle2, Eye, EyeOff, GraduationCap, Lock } from 'lucide-react';
import { LoginIllustration } from '@/components/auth/login-illustration';
import { cn } from '@/lib/utils';

/** The frame of every page before sign-in (login, forgot password, set password, sign up): illustration left, form on navy right. */

const list: Variants = { hidden: {}, show: { transition: { staggerChildren: 0.08, delayChildren: 0.25 } } };
export const item: Variants = { hidden: { opacity: 0, y: 14 }, show: { opacity: 1, y: 0, transition: { duration: 0.45, ease: [0.22, 1, 0.36, 1] } } };

/** Pill input for the navy panel. Colours come from tokens; focus ring is white for contrast on navy. */
export const pill = 'h-12 w-full rounded-full border border-primary-foreground/25 bg-surface/10 pl-11 pr-4 text-sm text-primary-foreground placeholder:text-primary-foreground/60 transition-colors duration-btn hover:border-sky focus-visible:border-surface focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-surface aria-[invalid=true]:border-danger';
export const authLink = 'font-semibold text-sky underline-offset-2 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-surface';
export const submitClass = 'h-12 w-full rounded-full ring-offset-navy';

function Logo({ onNavy }: { onNavy?: boolean }) {
  return (
    <div className="flex items-center gap-3">
      <span className={cn('flex size-11 items-center justify-center rounded-xl', onNavy ? 'bg-surface text-navy' : 'bg-navy text-primary-foreground')}><GraduationCap className="size-6" aria-hidden /></span>
      <span className={cn('font-display text-xl font-bold leading-none', onNavy ? 'text-primary-foreground' : 'text-navy')}>Scholar Clone<span className={cn('block pt-1 text-[0.6875rem] font-semibold uppercase tracking-[0.14em]', onNavy ? 'text-sky' : 'text-primary')}>College ERP</span></span>
    </div>
  );
}

export function AuthShell({ title, subtitle, children }: { title: string; subtitle: string; children: React.ReactNode }) {
  return (
    <main className="theme-paper relative flex min-h-screen items-center justify-center overflow-hidden bg-background p-0 sm:p-8">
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
        className="relative grid w-full max-w-[68.75rem] overflow-hidden bg-navy shadow-overlay sm:rounded-dialog lg:min-h-[40rem] lg:grid-cols-[1.05fr_1fr] lg:bg-surface">
        {/* curved navy panel (desktop) */}
        <svg aria-hidden viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-y-0 right-0 hidden h-full w-[56%] fill-navy lg:block">
          <path d="M32 0C10 20 36 38 20 58C6 76 22 90 14 100L100 100L100 0Z" />
        </svg>

        {/* left: brand and illustration */}
        <section aria-label="Scholar Clone College ERP" className="relative hidden flex-col justify-between p-10 lg:flex">
          <motion.div initial={{ opacity: 0, x: -12 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.3, duration: 0.5 }}><Logo /></motion.div>
          <motion.div initial={{ opacity: 0, scale: 0.94 }} animate={{ opacity: 1, scale: 1 }} transition={{ delay: 0.35, duration: 0.7, ease: [0.22, 1, 0.36, 1] }} className="mx-auto w-full max-w-[29.375rem]">
            <LoginIllustration className="h-auto w-full" />
          </motion.div>
          <div><p className="font-display text-lg font-bold text-navy">Admissions, fees, exams and campus life in one place.</p><p className="mt-1 text-support text-subtle">&copy; 2026 Scholar Clone College ERP</p></div>
        </section>

        {/* right: the form on navy */}
        <section className="relative flex items-center px-6 py-12 sm:px-12 lg:pl-24 lg:pr-12">
          <motion.div variants={list} initial="hidden" animate="show" className="w-full max-w-[22.5rem] text-primary-foreground">
            <motion.div variants={item} className="mb-8 lg:hidden"><Logo onNavy /></motion.div>
            <motion.h1 variants={item} className="text-[2.5rem] font-bold leading-[48px] !text-primary-foreground">{title}</motion.h1>
            <motion.p variants={item} className="mt-1 text-sm text-primary-foreground/80">{subtitle}</motion.p>
            {children}
          </motion.div>
        </section>
      </motion.div>
    </main>
  );
}

export function AuthError({ children }: { children: React.ReactNode }) {
  const ref = React.useRef<HTMLDivElement>(null);
  // the message sits above the form, the button that caused it below: on a phone it is off the screen
  React.useEffect(() => { ref.current?.scrollIntoView({ block: 'nearest' }); }, [children]);
  if (!children) return null;
  return <div ref={ref} role="alert" className="flex items-center gap-2 rounded-control bg-surface px-3 py-2 text-sm font-medium text-danger-fg"><AlertCircle className="size-4 shrink-0" aria-hidden />{children}</div>;
}

export function AuthDone({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div role="status" className="rounded-card bg-surface p-4 text-sm text-foreground">
      <p className="flex items-center gap-2 font-semibold text-success-fg"><CheckCircle2 className="size-5 shrink-0" aria-hidden />{title}</p>
      <div className="mt-2 text-text-secondary">{children}</div>
    </div>
  );
}

export function BackToLogin({ lead }: { lead?: string }) {
  return <motion.p variants={item} className="mt-6 text-center text-support text-primary-foreground/75">{lead ?? 'Remembered it?'}{' '}<Link href="/login" className={authLink}>Back to sign in</Link></motion.p>;
}

/** A labelled pill with an icon and its error under it. */
export function PillField({ id, label, icon: Icon, error, children }: { id: string; label: string; icon?: React.ComponentType<{ className?: string; 'aria-hidden'?: boolean }>; error?: string; children: React.ReactNode }) {
  return (
    <motion.div variants={item}>
      <label htmlFor={id} className="mb-1.5 block text-sm font-medium">{label}</label>
      <div className="relative">{Icon && <Icon className="pointer-events-none absolute left-4 top-1/2 size-4 -translate-y-1/2 text-primary-foreground/70" aria-hidden />}{children}</div>
      {error && <p id={`${id}-error`} role="alert" className="mt-1.5 flex items-center gap-1.5 text-support font-medium text-primary-foreground"><AlertCircle className="size-3.5 shrink-0" aria-hidden />{error}</p>}
    </motion.div>
  );
}

export const PasswordPill = React.forwardRef<HTMLInputElement, Omit<React.InputHTMLAttributes<HTMLInputElement>, 'type'> & { id: string; label: string; error?: string }>(
  ({ id, label, error, className, ...props }, ref) => {
    const [show, setShow] = React.useState(false);
    return (
      <PillField id={id} label={label} icon={Lock} error={error}>
        <input ref={ref} id={id} type={show ? 'text' : 'password'} aria-invalid={!!error} className={cn(pill, 'pr-12', className)} {...props} />
        <button type="button" onClick={() => setShow((s) => !s)} aria-label={show ? 'Hide password' : 'Show password'} aria-pressed={show} className="absolute right-2 top-1/2 flex size-8 -translate-y-1/2 items-center justify-center rounded-full text-primary-foreground/80 hover:bg-surface/15 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-surface">{show ? <EyeOff className="size-4" /> : <Eye className="size-4" />}</button>
      </PillField>
    );
  },
);
PasswordPill.displayName = 'PasswordPill';

export interface AuthAnswer { ok: boolean; status: number; message: string; fields: Record<string, string>; data?: Record<string, any> }

/** Calls one of the pages' own endpoints (app/api/auth/public). */
export async function authCall(action: string, body: unknown): Promise<AuthAnswer> {
  try {
    const res = await fetch(`/api/auth/public/${action}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    const j = await res.json().catch(() => null);
    const fields = Object.fromEntries(Object.entries((j?.error?.fields ?? {}) as Record<string, string[]>).map(([k, v]) => [k, v[0]]));
    return { ok: res.ok, status: res.status, message: j?.message ?? (res.ok ? '' : 'Something went wrong. Try again.'), fields, data: j?.data };
  } catch {
    return { ok: false, status: 0, message: 'Cannot reach the server. Check your connection and try again.', fields: {} };
  }
}
