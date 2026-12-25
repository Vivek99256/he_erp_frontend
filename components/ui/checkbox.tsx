'use client';
import * as C from '@radix-ui/react-checkbox';
import * as R from '@radix-ui/react-radio-group';
import * as S from '@radix-ui/react-switch';
import * as React from 'react';
import { Check, Minus } from 'lucide-react';
import { cn } from '@/lib/utils';

export const Checkbox = React.forwardRef<React.ElementRef<typeof C.Root>, React.ComponentPropsWithoutRef<typeof C.Root>>(({ className, ...p }, ref) => (
  <C.Root ref={ref} className={cn('flex size-[1.125rem] shrink-0 items-center justify-center rounded-[5px] border border-border bg-surface transition-colors hover:border-primary disabled:cursor-not-allowed disabled:opacity-50 data-[state=checked]:border-primary data-[state=checked]:bg-primary data-[state=indeterminate]:border-primary data-[state=indeterminate]:bg-primary aria-[invalid=true]:border-danger', className)} {...p}>
    <C.Indicator className="text-primary-foreground">{p.checked === 'indeterminate' ? <Minus className="size-3.5" strokeWidth={3} /> : <Check className="size-3.5" strokeWidth={3} />}</C.Indicator>
  </C.Root>
));
Checkbox.displayName = 'Checkbox';

export const RadioGroup = R.Root;
export const RadioGroupItem = React.forwardRef<React.ElementRef<typeof R.Item>, React.ComponentPropsWithoutRef<typeof R.Item>>(({ className, ...p }, ref) => (
  <R.Item ref={ref} className={cn('flex size-[1.125rem] shrink-0 items-center justify-center rounded-full border border-border bg-surface transition-colors hover:border-primary disabled:cursor-not-allowed disabled:opacity-50 data-[state=checked]:border-primary', className)} {...p}>
    <R.Indicator className="size-2.5 rounded-full bg-primary" />
  </R.Item>
));
RadioGroupItem.displayName = 'RadioGroupItem';

export const Switch = React.forwardRef<React.ElementRef<typeof S.Root>, React.ComponentPropsWithoutRef<typeof S.Root>>(({ className, ...p }, ref) => (
  <S.Root ref={ref} className={cn('inline-flex h-6 w-11 shrink-0 items-center rounded-full border border-transparent bg-border transition-colors duration-btn disabled:cursor-not-allowed disabled:opacity-50 data-[state=checked]:bg-primary', className)} {...p}>
    <S.Thumb className="block size-5 translate-x-0.5 rounded-full bg-surface shadow-card transition-transform duration-btn data-[state=checked]:translate-x-[22px]" />
  </S.Root>
));
Switch.displayName = 'Switch';

/** Checkbox / radio / switch row with an associated label. */
export function OptionLabel({ id, children, helper }: { id: string; children: React.ReactNode; helper?: string }) {
  return <label htmlFor={id} className="flex cursor-pointer flex-col text-sm text-foreground"><span>{children}</span>{helper && <span className="text-support text-text-secondary">{helper}</span>}</label>;
}
