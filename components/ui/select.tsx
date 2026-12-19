'use client';
import * as S from '@radix-ui/react-select';
import * as React from 'react';
import { Check, ChevronDown } from 'lucide-react';
import { cn } from '@/lib/utils';
import { controlBase } from './field';

export interface Option { value: string; label: string; disabled?: boolean }
interface SelectProps { 'aria-label'?: string; id?: string; value?: string; onValueChange?: (v: string) => void; options: Option[]; placeholder?: string; disabled?: boolean; 'aria-invalid'?: boolean; 'aria-describedby'?: string; className?: string; triggerClassName?: string }

/** Single select built on Radix Select. */
export function Select({ id, value, onValueChange, options, placeholder = 'Select...', disabled, className, triggerClassName, ...aria }: SelectProps) {
  return (
    <S.Root value={value} onValueChange={onValueChange} disabled={disabled}>
      <S.Trigger id={id} className={cn(controlBase, 'flex min-w-0 items-center justify-between gap-2 text-left [&>span]:min-w-0 [&>span]:truncate data-[placeholder]:text-text-secondary', triggerClassName, className)} {...aria}>
        <S.Value placeholder={placeholder} /><S.Icon className="shrink-0"><ChevronDown className="size-4 text-text-secondary" /></S.Icon>
      </S.Trigger>
      <S.Portal>
        <S.Content position="popper" sideOffset={6} className="z-[90] max-h-72 min-w-[var(--radix-select-trigger-width)] overflow-hidden rounded-card border border-border bg-surface p-1.5 shadow-overlay animate-in fade-in-0 zoom-in-95">
          <S.Viewport>
            {options.map((o) => (
              <S.Item key={o.value} value={o.value} disabled={o.disabled} className="relative flex cursor-pointer select-none items-center rounded-control py-2 pl-8 pr-3 text-sm outline-none data-[disabled]:opacity-50 data-[highlighted]:bg-primary-soft data-[highlighted]:text-primary">
                <span className="absolute left-2.5 flex size-4 items-center justify-center"><S.ItemIndicator><Check className="size-3.5 text-primary" /></S.ItemIndicator></span>
                <S.ItemText>{o.label}</S.ItemText>
              </S.Item>
            ))}
          </S.Viewport>
        </S.Content>
      </S.Portal>
    </S.Root>
  );
}
