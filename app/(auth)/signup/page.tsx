'use client';
import * as React from 'react';
import { flushSync } from 'react-dom';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { motion } from 'framer-motion';
import { ArrowRight, BookOpen, Building2, Check, ImagePlus, Mail, Phone, User, UserCog } from 'lucide-react';
import { AuthError, AuthShell, PillField, authCall, authLink, item, pill, submitClass, type AuthAnswer } from '@/components/auth/auth-shell';
import { LogoCrop } from '@/components/auth/logo-crop';
import { Button } from '@/components/ui/button';
import { OtpInput } from '@/components/ui/otp-input';
import { toast } from '@/stores/toast-store';
import { cn } from '@/lib/utils';

/**
 * Sign up, step for step like the old ERP's /signup page: details > OTP > "Use Preload Data" or "Use Your Institute Data"
 * > setup of the new institute (logo, boards, sections) > signed in. Laravel checks everything again.
 */
type Step = 'details' | 'otp' | 'choose' | 'setup';
const EMPTY = { user_type: 'Admin', first_name: '', last_name: '', email: '', institute_name: '', institute_type: '', mobile: '' };
type Form = typeof EMPTY;
type Errors = Record<string, string>;
const BOARDS = [['GSEB', 'GSEB'], ['BSEB', 'BSEB'], ['BSEAP', 'BSEAP'], ['CBSE', 'CBSE']];
const SECTIONS = [['PRE-PRIMARY', 'Pre-Primary'], ['PRIMARY', 'Primary'], ['SECONDARY', 'Secondary'], ['HIGH-SECONDARY', 'Higher-Secondary']];
/** An unfinished sign up survives a reload (phones often reload the tab after a look at the mail app). No OTP is kept. */
const SAVED = 'he-signup';
/** Where each way in ends, as in the old ERP: a new institute starts on its setup checklist. */
const LANDING = { 'signup-preload': '/overview/dashboard/executive', 'signup-institute': '/account/onboarding' };

const NAME = /^[a-zA-Z]+(\s[a-zA-Z]+)*$/;
const clean = (f: Form): Form => Object.fromEntries(Object.entries(f).map(([k, v]) => [k, v.trim()])) as Form;
function checkNames(f: Form, bad: Errors) {
  for (const [key, label] of [['first_name', 'first name'], ['last_name', 'last name']] as const) {
    if (!f[key]) bad[key] = `Enter your ${label}`;
    else if (!NAME.test(f[key])) bad[key] = 'Use English letters only';
  }
}
function checkInstitute(f: Form, bad: Errors) {
  if (!f.institute_name) bad.institute_name = 'Enter the institute name';
  if (!f.institute_type) bad.institute_type = 'Select School or College';
}

const selectClass = `${pill} appearance-none [&>option]:text-foreground`;
const locked = 'cursor-default opacity-70';
const textButton = `text-sm ${authLink} disabled:cursor-default disabled:text-primary-foreground/60 disabled:no-underline`;

function Choices({ legend, options, selected, onToggle }: { legend: string; options: string[][]; selected: string[]; onToggle: (value: string) => void }) {
  return (
    <motion.fieldset variants={item}>
      <legend className="mb-1.5 text-sm font-medium">{legend}</legend>
      <div className="grid grid-cols-2 gap-2">
        {options.map(([value, label]) => (
          <label key={value} className="cursor-pointer">
            <input type="checkbox" className="peer sr-only" checked={selected.includes(value)} onChange={() => onToggle(value)} />
            <span className={cn('flex h-12 items-center justify-between gap-2 rounded-card border px-3 text-sm font-semibold transition-colors peer-focus-visible:ring-2 peer-focus-visible:ring-surface',
              selected.includes(value) ? 'border-sky bg-surface text-navy ring-1 ring-sky' : 'border-primary-foreground/25 bg-surface/10 hover:border-sky')}>
              <span className="flex min-w-0 items-center gap-2"><BookOpen className="size-4 shrink-0" aria-hidden /><span className="min-w-0 break-words leading-tight">{label}</span></span>
              {selected.includes(value) && <Check className="size-4 shrink-0 text-primary" aria-hidden />}
            </span>
          </label>
        ))}
      </div>
    </motion.fieldset>
  );
}

export default function SignupPage() {
  const router = useRouter();
  const [step, setStep] = React.useState<Step>('details');
  const [form, setForm] = React.useState<Form>(EMPTY);
  const [errors, setErrors] = React.useState<Errors>({});
  const [error, setError] = React.useState('');
  const [busy, setBusy] = React.useState('');
  const [signup, setSignup] = React.useState('');   // the server's id of this sign up
  const [otp, setOtp] = React.useState('');
  const [note, setNote] = React.useState('');
  const [wait, setWait] = React.useState(0);
  const [demo, setDemo] = React.useState<string | null>(null);
  const [boards, setBoards] = React.useState<string[]>([]);
  const [sections, setSections] = React.useState<string[]>([]);
  const [logo, setLogo] = React.useState('');
  const [cropFile, setCropFile] = React.useState<File | null>(null);
  const [restored, setRestored] = React.useState(false);
  const file = React.useRef<HTMLInputElement>(null);
  const moved = React.useRef(false);
  const reveal = React.useRef(false); // a failed check moves to the first field that needs fixing

  React.useEffect(() => {
    try {
      const s = JSON.parse(sessionStorage.getItem(SAVED) ?? 'null');
      if (s?.signup && s.step) {
        setSignup(s.signup); setStep(s.step); setForm({ ...EMPTY, ...s.form }); setNote(s.note ?? ''); setDemo(s.demo ?? null);
        setBoards(s.boards ?? []); setSections(s.sections ?? []); setLogo(s.logo ?? '');
      }
    } catch { /* nothing to restore */ }
    setRestored(true);
  }, []);
  React.useEffect(() => {
    if (!restored) return;
    try {
      if (signup) sessionStorage.setItem(SAVED, JSON.stringify({ step, form, signup, note, demo, boards, sections, logo }));
      else sessionStorage.removeItem(SAVED);
    } catch { /* storage is full or switched off: a reload starts again */ }
  }, [restored, step, form, signup, note, demo, boards, sections, logo]);

  React.useEffect(() => {
    if (wait <= 0) return;
    const t = setTimeout(() => setWait(wait - 1), 1000);
    return () => clearTimeout(t);
  }, [wait]);

  React.useEffect(() => {
    if (!reveal.current) return;
    reveal.current = false;
    document.querySelector<HTMLElement>('main [aria-invalid="true"]')?.focus(); // focus also scrolls to it
  }, [errors]);

  // after a step change, start the person where the new step starts
  React.useEffect(() => {
    if (!moved.current) return;
    moved.current = false;
    document.getElementById(step === 'otp' ? 'otp' : step === 'choose' ? 'preference' : step === 'setup' ? 'logo' : 'first_name')?.focus();
  }, [step]);

  const go = (to: Step) => { moved.current = true; setErrors({}); setError(''); setStep(to); };
  const restart = (message: string) => { setSignup(''); setOtp(''); go('details'); setError(message); };
  const set = (k: keyof Form) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => { const v = e.target.value; setForm((f) => ({ ...f, [k]: v })); setErrors((x) => ({ ...x, [k]: '' })); };
  const toggle = (setList: React.Dispatch<React.SetStateAction<string[]>>) => (value: string) => { setError(''); setList((list) => (list.includes(value) ? list.filter((v) => v !== value) : [...list, value])); };

  /** Sends one step; on an error shows it under its field or above the form. */
  const send = async (action: string, body: unknown): Promise<AuthAnswer | null> => {
    setBusy(action); setError(''); setErrors({});
    const res = await authCall(action, body);
    if (res.ok) return res;
    setBusy('');
    if (res.status === 410) { restart(res.message); return null; }
    if (res.fields.otp) setOtp(''); // a wrong OTP is typed again from the first box
    reveal.current = true;
    setErrors(res.fields);
    if (!Object.keys(res.fields).length || step === 'setup') setError(res.message);
    return null;
  };
  /** Client-side checks first; true when there is nothing to fix. */
  const fine = (check: (f: Form, bad: Errors) => void) => {
    const bad: Errors = {};
    check(clean(form), bad);
    reveal.current = true;
    setErrors(bad); setError('');
    return !Object.keys(bad).length;
  };

  const sendOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!fine((f, bad) => {
      checkNames(f, bad);
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(f.email)) bad.email = 'Enter a valid e-mail';
      checkInstitute(f, bad);
      if (!/^\d{10}$/.test(f.mobile)) bad.mobile = 'Enter a 10 digit mobile number';
    })) return;
    const res = await send('signup-otp', clean(form));
    if (!res) return;
    setBusy(''); setSignup(res.data?.signup ?? ''); setNote(res.message); setWait(res.data?.resend_in ?? 30); setOtp(''); go('otp');
  };
  const resend = async () => {
    const res = await send('signup-resend', { signup });
    if (!res) return;
    setBusy(''); setNote(`OTP sent again. ${res.message}`); setWait(res.data?.resend_in ?? 30); setOtp('');
  };
  const verify = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!/^\d{6}$/.test(otp)) { reveal.current = true; setErrors({ otp: 'Enter the 6 digit OTP' }); return; }
    const res = await send('signup-verify', { signup, otp });
    if (!res) return;
    setBusy(''); setDemo(res.data?.preload ?? null); setOtp(''); go('choose');
  };
  const finish = async (action: 'signup-preload' | 'signup-institute', body: unknown) => {
    const res = await send(action, body);
    if (!res) return;
    try { sessionStorage.removeItem(SAVED); } catch { /* nothing saved */ }
    (res.data?.mailed ? toast.success : toast.warning)(res.message);
    router.push(LANDING[action]);
  };
  const preload = () => {
    if (!fine(checkNames)) return;
    const f = clean(form);
    finish('signup-preload', { signup, first_name: f.first_name, last_name: f.last_name });
  };
  const ownInstitute = () => { if (fine((f, bad) => { checkNames(f, bad); checkInstitute(f, bad); })) go('setup'); };
  const createInstitute = (e: React.FormEvent) => {
    e.preventDefault();
    if (!boards.length || !sections.length) {
      flushSync(() => setError('')); // the same message a second time is scrolled into view again
      setError('Please Choose Board and Section!');
      return;
    }
    const f = clean(form);
    finish('signup-institute', { signup, first_name: f.first_name, last_name: f.last_name, institute_name: f.institute_name, institute_type: f.institute_type, boards, sections, logo });
  };

  const sent = step !== 'details';
  // the OTP goes to what is in these two boxes, so they stop changing as soon as it is asked for
  const addressed = sent || busy === 'signup-otp';
  const input = (k: keyof Form, props: React.InputHTMLAttributes<HTMLInputElement> & { label: string; icon: React.ComponentType<{ className?: string }> }) => {
    const { label, icon, className, ...rest } = props;
    return (
      <PillField id={k} label={label} icon={icon} error={errors[k]}>
        <input id={k} aria-invalid={!!errors[k]} aria-describedby={errors[k] ? `${k}-error` : undefined} className={cn(pill, rest.readOnly && locked, className)} value={form[k]} onChange={set(k)} {...rest} />
      </PillField>
    );
  };
  const subtitle = { details: 'Hello! Welcome.', otp: 'Enter the OTP to continue.', choose: 'Your OTP is confirmed.', setup: 'Your institute, its boards and sections.' }[step];

  return (
    <AuthShell title={step === 'setup' ? 'Setup your details' : 'Sign up'} subtitle={subtitle}>
      {step !== 'setup' ? (
        <form noValidate onSubmit={step === 'details' ? sendOtp : step === 'otp' ? verify : (e) => e.preventDefault()} className="mt-7 space-y-4">
          <AuthError>{error}</AuthError>

          <motion.fieldset variants={item}>
            <legend className="mb-2 text-sm font-medium">Select user type</legend>
            <label className="inline-flex flex-col items-center gap-1.5">
              <input type="radio" name="user_type" value="Admin" checked readOnly className="peer sr-only" />
              <span className="flex size-16 items-center justify-center rounded-2xl bg-surface text-navy ring-2 ring-sky peer-focus-visible:ring-4"><UserCog className="size-8" aria-hidden /></span>
              <span className="text-support font-semibold">Admin</span>
            </label>
          </motion.fieldset>

          <div className="grid gap-4 sm:grid-cols-2 sm:gap-3">
            {input('first_name', { label: 'First name', icon: User, autoComplete: 'given-name', maxLength: 100, placeholder: 'First name' })}
            {input('last_name', { label: 'Last name', icon: User, autoComplete: 'family-name', maxLength: 100, placeholder: 'Last name' })}
          </div>
          {input('email', { label: 'E-mail address', icon: Mail, type: 'email', autoComplete: 'email', maxLength: 100, placeholder: 'Email address', readOnly: addressed })}
          {input('institute_name', { label: 'Institute name', icon: Building2, autoComplete: 'organization', maxLength: 250, placeholder: 'Enter institute name' })}
          <PillField id="institute_type" label="Select institute type" icon={BookOpen} error={errors.institute_type}>
            <select id="institute_type" aria-invalid={!!errors.institute_type} className={selectClass} value={form.institute_type} onChange={set('institute_type')}>
              <option value="">Select institute</option><option value="school">School</option><option value="college">College</option>
            </select>
          </PillField>
          <PillField id="mobile" label="Mobile number" icon={Phone} error={errors.mobile}>
            <span aria-hidden className="pointer-events-none absolute left-11 top-1/2 -translate-y-1/2 text-sm font-medium text-primary-foreground/80">+91</span>
            <input id="mobile" type="tel" inputMode="numeric" autoComplete="tel-national" maxLength={10} placeholder="Mobile number" readOnly={addressed} aria-invalid={!!errors.mobile}
              className={cn(pill, 'pl-[5rem]', addressed && locked)} value={form.mobile} onChange={set('mobile')} />
          </PillField>
          {(step === 'otp' || step === 'choose') && <p className="!mt-2 text-right"><button type="button" className={textButton} disabled={!!busy} onClick={() => restart('')}>Change e-mail or mobile number</button></p>}

          {step === 'details' && <motion.div variants={item}><Button type="submit" size="lg" className={submitClass} loading={busy === 'signup-otp'}>Send OTP</Button></motion.div>}

          {step === 'otp' && (
            <motion.div variants={item} className="space-y-3">
              <div>
                <label htmlFor="otp" className="mb-1.5 block text-sm font-medium">Enter OTP</label>
                <div className="text-foreground"><OtpInput id="otp" value={otp} onChange={(v) => { setOtp(v); setErrors((x) => ({ ...x, otp: '' })); }} aria-invalid={!!errors.otp} /></div>
                {errors.otp && <p role="alert" className="mt-1.5 text-support font-medium">{errors.otp}</p>}
              </div>
              <p role="status" className="text-support text-primary-foreground/75">{note}</p>
              <p><button type="button" className={textButton} disabled={wait > 0 || !!busy} onClick={resend}>{wait > 0 ? `Resend OTP in ${wait}s` : 'Resend OTP'}</button></p>
              <Button type="submit" size="lg" className={submitClass} loading={busy === 'signup-verify'} disabled={!!busy}>Sign up</Button>
            </motion.div>
          )}
        </form>
      ) : (
        <form noValidate onSubmit={createInstitute} className="mt-7 space-y-4">
          <AuthError>{error}</AuthError>
          <PillField id="institute_readonly" label="Institute name" icon={Building2}>
            <input id="institute_readonly" readOnly className={cn(pill, locked)} value={form.institute_name} />
          </PillField>
          <motion.div variants={item}>
            <p className="mb-1.5 text-sm font-medium">Upload institute logo</p>
            <button id="logo" type="button" onClick={() => file.current?.click()} aria-label={logo ? 'Change institute logo' : 'Upload institute logo, PNG, JPG or WebP'}
              className="flex h-28 w-full items-center justify-center rounded-card border border-dashed border-primary-foreground/40 bg-surface/10 hover:border-sky focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-surface">
              {logo
                ? <img src={logo} alt="Your logo" className="h-20 w-60 rounded-control bg-surface object-contain" />
                : <span className="flex flex-col items-center gap-1.5 text-support text-primary-foreground/80"><ImagePlus className="size-6" aria-hidden />PNG, JPG or WebP</span>}
            </button>
            <input ref={file} type="file" accept="image/png,image/jpeg,image/webp" className="hidden" aria-label="Institute logo file"
              onChange={(e) => { setCropFile(e.target.files?.[0] ?? null); e.target.value = ''; }} />
            {logo && <p className="mt-1.5 text-right"><button type="button" className={textButton} onClick={() => setLogo('')}>Remove logo</button></p>}
          </motion.div>
          <Choices legend="Choose board" options={BOARDS} selected={boards} onToggle={toggle(setBoards)} />
          <Choices legend="Choose section" options={SECTIONS} selected={sections} onToggle={toggle(setSections)} />
          <motion.div variants={item}><Button type="submit" size="lg" className={submitClass} loading={busy === 'signup-institute'}>Save &amp; Continue<ArrowRight aria-hidden /></Button></motion.div>
          <p className="text-center"><button type="button" className={textButton} disabled={!!busy} onClick={() => go('choose')}>Back</button></p>
        </form>
      )}

      {step === 'choose' && (
        <motion.section variants={item} aria-labelledby="preference" className="mt-6 border-t border-primary-foreground/20 pt-5">
          <h2 id="preference" tabIndex={-1} className="text-sm font-semibold !text-primary-foreground focus-visible:outline-none">Choose your preference</h2>
          <div className="mt-3 grid gap-3">
            {demo && <Button type="button" size="lg" className={submitClass} loading={busy === 'signup-preload'} disabled={!!busy} onClick={preload}>Use Preload Data</Button>}
            <Button type="button" size="lg" variant="secondary" className={submitClass} disabled={!!busy} onClick={ownInstitute}>Use Your Institute Data</Button>
          </div>
          <p className="mt-3 text-support text-primary-foreground/70">{demo ? `Preload data: look around in ${demo}, which already has sample records. ` : ''}Your institute data: set up your own institute.</p>
        </motion.section>
      )}

      {step !== 'setup' && <motion.p variants={item} className="mt-6 text-center text-support text-primary-foreground/75">Already have an account?{' '}<Link href="/login" className={authLink}>Log in</Link></motion.p>}

      {cropFile && <LogoCrop file={cropFile} onClose={() => setCropFile(null)} onCrop={(data) => { setLogo(data); setCropFile(null); }}
        onCloseFocus={() => document.getElementById('logo')?.focus()} />}
    </AuthShell>
  );
}
