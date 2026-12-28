'use client';
import * as React from 'react';
import { cn } from '@/lib/utils';

export function OtpInput({ length = 6, value, onChange, disabled, 'aria-invalid': inv, id }: { length?: number; value: string; onChange: (v: string) => void; disabled?: boolean; 'aria-invalid'?: boolean; id?: string }) {
  const refs = React.useRef<(HTMLInputElement | null)[]>([]);
  // an emptied box keeps its place (a space in the value), so the digits after it do not move left
  const chars = Array.from({ length }, (_, i) => (value[i] ?? '').trim());
  /** Writes digits from box i on. */
  const set = (i: number, digits: string) => {
    const a = [...chars];
    for (let j = 0; j < Math.max(1, digits.length) && i + j < length; j++) a[i + j] = digits[j] ?? '';
    onChange(a.map((x) => x || ' ').join('').trimEnd());
  };
  return (
    <div role="group" aria-label="One-time passcode" className="flex gap-2">
      {chars.map((c, i) => (
        <input key={i} id={i === 0 ? id : undefined} ref={(el) => { refs.current[i] = el; }} value={c} inputMode="numeric" autoComplete={i === 0 ? 'one-time-code' : 'off'} disabled={disabled} aria-label={`Digit ${i + 1}`} aria-invalid={inv}
          // the digit is selected, so typing replaces it
          onFocus={(e) => e.target.select()} onMouseUp={(e) => e.preventDefault()}
          // onInput, not onChange: React leaves out a digit typed over the same digit, and the focus must still move on
          onInput={(e) => {
            let d = e.currentTarget.value.replace(/\D/g, '');
            if (c && d.length === 2) d = d.replace(c, ''); // typed beside the digit that was there: keep the new one
            // more than one digit: a code filled in by the phone or keyboard, spread over the boxes; a whole code from the first
            const from = d.length >= length ? 0 : i;
            set(from, d);
            if (d) refs.current[Math.min(from + d.length, length - 1)]?.focus();
          }}
          onKeyDown={(e) => { if (e.key === 'Backspace' && !c && i > 0) refs.current[i - 1]?.focus(); if (e.key === 'ArrowLeft' && i > 0) refs.current[i - 1]?.focus(); if (e.key === 'ArrowRight' && i < length - 1) refs.current[i + 1]?.focus(); }}
          onPaste={(e) => { const d = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, length); if (d) { e.preventDefault(); onChange(d); refs.current[Math.min(d.length, length - 1)]?.focus(); } }}
          className={cn('h-11 w-10 rounded-control border border-border bg-surface text-center text-lg font-semibold tabular outline-none transition-colors hover:border-sky focus-visible:border-primary focus-visible:ring-2 focus-visible:ring-primary/30 disabled:bg-background aria-[invalid=true]:border-danger')} />
      ))}
    </div>
  );
}
