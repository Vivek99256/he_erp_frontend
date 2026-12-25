'use client';
import * as React from 'react';
import { Eye, EyeOff, Loader2, Minus, Plus, Search, X } from 'lucide-react';
import { cn } from '@/lib/utils';
import { controlBase } from './field';

export interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> { loading?: boolean; leading?: React.ReactNode }

export const Input = React.forwardRef<HTMLInputElement, InputProps>(({ className, loading, leading, ...props }, ref) => (
  <div className="relative">
    {leading && <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-text-secondary [&_svg]:size-4">{leading}</span>}
    <input ref={ref} className={cn(controlBase, leading && 'pl-9', loading && 'pr-9', className)} {...props} />
    {loading && <Loader2 className="absolute right-3 top-1/2 size-4 -translate-y-1/2 animate-spin text-text-secondary" aria-label="Loading" />}
  </div>
));
Input.displayName = 'Input';

export const PasswordInput = React.forwardRef<HTMLInputElement, InputProps>(({ className, ...props }, ref) => {
  const [show, setShow] = React.useState(false);
  return (
    <div className="relative">
      <input ref={ref} type={show ? 'text' : 'password'} className={cn(controlBase, 'pr-10', className)} {...props} />
      <button type="button" onClick={() => setShow((s) => !s)} aria-label={show ? 'Hide password' : 'Show password'} aria-pressed={show}
        className="absolute right-1 top-1/2 flex size-8 -translate-y-1/2 items-center justify-center rounded-control text-text-secondary hover:bg-primary-soft hover:text-primary">
        {show ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
      </button>
    </div>
  );
});
PasswordInput.displayName = 'PasswordInput';

export const SearchInput = React.forwardRef<HTMLInputElement, Omit<InputProps, 'leading'> & { onClear?: () => void }>(({ className, value, onClear, ...props }, ref) => (
  <div className="relative">
    <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-text-secondary" aria-hidden />
    <input ref={ref} type="search" value={value} className={cn(controlBase, 'pl-9 pr-9 [&::-webkit-search-cancel-button]:hidden', className)} {...props} />
    {value && onClear && (
      <button type="button" onClick={onClear} aria-label="Clear search" className="absolute right-1 top-1/2 flex size-7 -translate-y-1/2 items-center justify-center rounded-control text-text-secondary hover:bg-primary-soft hover:text-primary"><X className="size-4" /></button>
    )}
  </div>
));
SearchInput.displayName = 'SearchInput';

interface NumberInputProps extends Omit<InputProps, 'value' | 'onChange' | 'type'> { value?: number; onValueChange?: (v: number | undefined) => void; min?: number; max?: number; step?: number }
export const NumberInput = React.forwardRef<HTMLInputElement, NumberInputProps>(({ className, value, onValueChange, min, max, step = 1, disabled, ...props }, ref) => {
  const clamp = (n: number) => Math.min(max ?? Infinity, Math.max(min ?? -Infinity, n));
  return (
    <div className="relative">
      <input ref={ref} type="number" inputMode="decimal" value={value ?? ''} min={min} max={max} step={step} disabled={disabled}
        onChange={(e) => onValueChange?.(e.target.value === '' ? undefined : Number(e.target.value))}
        className={cn(controlBase, 'tabular pr-[72px] [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none', className)} {...props} />
      <div className="absolute right-1 top-1/2 flex -translate-y-1/2 gap-0.5">
        <button type="button" disabled={disabled} aria-label="Decrease" onClick={() => onValueChange?.(clamp((value ?? 0) - step))} className="flex size-7 items-center justify-center rounded-control text-text-secondary hover:bg-primary-soft hover:text-primary disabled:opacity-50"><Minus className="size-3.5" /></button>
        <button type="button" disabled={disabled} aria-label="Increase" onClick={() => onValueChange?.(clamp((value ?? 0) + step))} className="flex size-7 items-center justify-center rounded-control text-text-secondary hover:bg-primary-soft hover:text-primary disabled:opacity-50"><Plus className="size-3.5" /></button>
      </div>
    </div>
  );
});
NumberInput.displayName = 'NumberInput';

export const Textarea = React.forwardRef<HTMLTextAreaElement, React.TextareaHTMLAttributes<HTMLTextAreaElement>>(({ className, ...props }, ref) => (
  <textarea ref={ref} className={cn(controlBase, 'h-auto min-h-[5.5rem] py-2 leading-6 group-data-[density=compact]/form:h-auto group-data-[density=compact]/form:min-h-[4.5rem]', className)} {...props} />
));
Textarea.displayName = 'Textarea';
