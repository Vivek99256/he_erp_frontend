'use client';
import * as React from 'react';
import { cn } from '@/lib/utils';

export function OtpInput({ length = 6, value, onChange, disabled, 'aria-invalid': inv, id }: { length?: number; value: string; onChange: (v: string) => void; disabled?: boolean; 'aria-invalid'?: boolean; id?: string }) {
  const refs = React.useRef<(HTMLInputElement | null)[]>([]);
  const chars = Array.from({ length }, (_, i) => value[i] ?? '');
  const set = (i: number, c: string) => { const a = [...chars]; a[i] = c; onChange(a.join('')); };
  return (
    <div role="group" aria-label="One-time passcode" className="flex gap-2">
      {chars.map((c, i) => (
        <input key={i} id={i === 0 ? id : undefined} ref={(el) => { refs.current[i] = el; }} value={c} inputMode="numeric" autoComplete={i === 0 ? 'one-time-code' : 'off'} maxLength={1} disabled={disabled} aria-label={`Digit ${i + 1}`} aria-invalid={inv}
          onChange={(e) => { const d = e.target.value.replace(/\D/g, ''); set(i, d); if (d && i < length - 1) refs.current[i + 1]?.focus(); }}
          onKeyDown={(e) => { if (e.key === 'Backspace' && !c && i > 0) refs.current[i - 1]?.focus(); if (e.key === 'ArrowLeft' && i > 0) refs.current[i - 1]?.focus(); if (e.key === 'ArrowRight' && i < length - 1) refs.current[i + 1]?.focus(); }}
          onPaste={(e) => { const d = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, length); if (d) { e.preventDefault(); onChange(d); refs.current[Math.min(d.length, length - 1)]?.focus(); } }}
          className={cn('h-11 w-10 rounded-control border border-border bg-surface text-center text-lg font-semibold tabular outline-none transition-colors hover:border-sky focus-visible:border-primary focus-visible:ring-2 focus-visible:ring-primary/30 disabled:bg-background aria-[invalid=true]:border-danger')} />
      ))}
    </div>
  );
}
