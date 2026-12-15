'use client';
import * as React from 'react';
import { Check, ChevronRight, KeyRound } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { PageHeader } from '@/components/layout/page-header';
import { Button } from '@/components/ui/button';
import { PasswordInput, Input } from '@/components/ui/input';
import { Field } from '@/components/ui/field';
import { MOCK_NOTICE } from '@/lib/mock/gen';
import { toast } from '@/stores/toast-store';
import { cn } from '@/lib/utils';

/** Page frame for custom screens: header, body, sample-data footer. */
export function Page({ title, description, actions, children }: { title: string; description?: string; actions?: React.ReactNode; children: React.ReactNode }) {
  return (
    <>
      <PageHeader title={title} description={description} actions={actions} />
      {children}
      <p className="mt-3 text-support text-subtle">{MOCK_NOTICE}</p>
    </>
  );
}

/** Feedback for actions that would call a server. */
export const sampleToast = (title: string) => toast.info(title, 'Sample screen: no server is connected');

export function IconTile({ icon: Icon, className }: { icon: LucideIcon; className?: string }) {
  return <span className={cn('flex size-10 shrink-0 items-center justify-center rounded-control bg-primary-soft text-primary', className)}><Icon className="size-5" aria-hidden /></span>;
}

/** Fixed reference date so sample data never depends on the clock. */
export const BASE_DATE = '2026-12-15';
export function addDays(iso: string, n: number): string {
  const d = new Date(`${iso}T00:00:00Z`); d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}
export const hhmm = (h: number, m: number) => `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;

/**
 * Write-only secret. The saved value is never shown: only a masked hint. "Replace" reveals an empty password box.
 * Leaving it untouched keeps the stored secret.
 */
export function SecretField({ label, hint, helper, onChange }: { label: string; hint?: string; helper?: string; onChange?: (v: string) => void }) {
  const [replacing, setReplacing] = React.useState(false);
  const [value, setValue] = React.useState('');
  return (
    <Field label={label} helper={helper ?? (replacing ? 'Write-only: the new value replaces the stored one and is never shown again.' : 'Stored securely. It cannot be viewed after saving.')}>
      {(a) => replacing ? (
        <div className="flex gap-2">
          <div className="min-w-0 flex-1"><PasswordInput {...a} value={value} autoComplete="new-password" placeholder="Paste the new secret" onChange={(e) => { setValue(e.target.value); onChange?.(e.target.value); }} /></div>
          <Button type="button" variant="ghost" onClick={() => { setReplacing(false); setValue(''); onChange?.(''); }}>Cancel</Button>
        </div>
      ) : (
        <div className="flex gap-2">
          <div className="min-w-0 flex-1"><Input id={a.id} aria-describedby={a['aria-describedby']} readOnly value={hint ?? '••••••••••••'} leading={<KeyRound aria-hidden />} className="tabular text-text-secondary" aria-label={`${label} (masked)`} /></div>
          <Button type="button" variant="outline" onClick={() => setReplacing(true)}>Replace</Button>
        </div>
      )}
    </Field>
  );
}

export interface StepDef { id: string; label: string; hint?: string }
/** Numbered step ribbon used by the wizard-like screens. Completed steps can be revisited. */
export function StepRibbon({ steps, current, onSelect, done }: { steps: StepDef[]; current: number; onSelect?: (i: number) => void; done?: (i: number) => boolean }) {
  return (
    <nav aria-label="Progress" className="overflow-x-auto no-scrollbar">
      <ol className="flex min-w-max items-center gap-1">
        {steps.map((s, i) => {
          const isDone = done ? done(i) : i < current; const active = i === current;
          return (
            <li key={s.id} className="flex items-center gap-1">
              <button type="button" onClick={() => onSelect?.(i)} disabled={!onSelect || (i > current && !isDone)} aria-current={active ? 'step' : undefined}
                className={cn('flex items-center gap-2.5 rounded-control px-3 py-2 text-left transition-colors disabled:cursor-not-allowed', active ? 'bg-primary-soft' : 'hover:bg-background')}>
                <span className={cn('flex size-7 shrink-0 items-center justify-center rounded-full border text-support font-semibold tabular', isDone && !active ? 'border-success bg-success text-primary-foreground' : active ? 'border-primary bg-primary text-primary-foreground' : 'border-border bg-surface text-subtle')}>
                  {isDone && !active ? <Check className="size-4" aria-hidden /> : i + 1}
                </span>
                <span><span className={cn('block text-sm font-medium', active ? 'text-primary' : 'text-foreground')}>{s.label}</span>{s.hint && <span className="block text-support text-text-secondary">{s.hint}</span>}</span>
              </button>
              {i < steps.length - 1 && <ChevronRight className="size-4 shrink-0 text-subtle" aria-hidden />}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}

/** Small label/value list used inside cards. */
export function Meta({ items, cols = 2 }: { items: [string, React.ReactNode][]; cols?: 2 | 3 | 4 }) {
  return (
    <dl className={cn('grid gap-x-3 gap-y-2', cols === 2 && 'grid-cols-2', cols === 3 && 'grid-cols-2 sm:grid-cols-3', cols === 4 && 'grid-cols-2 sm:grid-cols-4')}>
      {items.map(([l, v]) => <div key={l} className="min-w-0"><dt className="text-support text-text-secondary">{l}</dt><dd className="truncate text-sm font-medium tabular">{v}</dd></div>)}
    </dl>
  );
}
