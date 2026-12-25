'use client';
import * as React from 'react';
import { cn } from '@/lib/utils';
import { AlertCircle } from 'lucide-react';

export interface FieldControlProps { id: string; 'aria-describedby'?: string; 'aria-invalid'?: boolean; 'aria-required'?: boolean; disabled?: boolean }
interface FieldProps { label?: string; required?: boolean; helper?: string; error?: string; disabled?: boolean; className?: string; children: (p: FieldControlProps) => React.ReactNode }

/** Wraps any control with label, required marker, helper and error text, wiring the ARIA attributes. */
export function Field({ label, required, helper, error, disabled, className, children }: FieldProps) {
  const id = React.useId();
  const helpId = `${id}-help`; const errId = `${id}-err`;
  const describedBy = [error ? errId : null, helper ? helpId : null].filter(Boolean).join(' ') || undefined;
  return (
    <div className={cn('flex flex-col gap-1.5', className)}>
      {label && (
        <label htmlFor={id} className="text-sm font-medium text-foreground">
          {label}{required && <span className="ml-0.5 text-danger-fg" aria-hidden>*</span>}{required && <span className="sr-only"> (required)</span>}
        </label>
      )}
      {children({ id, 'aria-describedby': describedBy, 'aria-invalid': error ? true : undefined, 'aria-required': required || undefined, disabled })}
      {error ? (
        <p id={errId} role="alert" className="flex items-center gap-1 text-support text-danger-fg"><AlertCircle className="size-3.5" aria-hidden />{error}</p>
      ) : helper ? (
        <p id={helpId} className="text-support text-text-secondary">{helper}</p>
      ) : null}
    </div>
  );
}

export const controlBase =
  'w-full rounded-control border border-border bg-surface px-3 text-sm text-foreground transition-colors duration-btn placeholder:text-text-muted hover:border-sky focus-visible:border-primary focus-visible:ring-2 focus-visible:ring-primary/30 focus-visible:ring-offset-0 disabled:cursor-not-allowed disabled:bg-background disabled:text-text-secondary aria-[invalid=true]:border-danger aria-[invalid=true]:focus-visible:ring-danger/30 h-10 group-data-[density=compact]/form:h-8 group-data-[density=compact]/form:text-[0.8125rem]';
