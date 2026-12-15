'use client';
import * as React from 'react';
import { CalendarDays, Clock } from 'lucide-react';
import { cn } from '@/lib/utils';
import { controlBase } from './field';
import { Popover, PopoverContent, PopoverTrigger } from './popover';
import { Calendar, parseISO } from './calendar';

const fmt = (s?: string) => (s ? parseISO(s)!.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }) : '');
type A = { id?: string; disabled?: boolean; 'aria-invalid'?: boolean; 'aria-describedby'?: string; 'aria-required'?: boolean; placeholder?: string };

export function DatePicker({ id, value, onValueChange, placeholder = 'Pick a date', disabled, min, max, 'aria-required': _r1, ...aria }: A & { value?: string; onValueChange?: (v: string) => void; min?: string; max?: string }) {
  const [open, setOpen] = React.useState(false);
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button id={id} type="button" disabled={disabled} className={cn(controlBase, 'flex items-center justify-between gap-2 text-left', !value && 'text-text-secondary')} {...aria}>
          <span>{value ? fmt(value) : placeholder}</span><CalendarDays className="size-4 text-text-secondary" aria-hidden />
        </button>
      </PopoverTrigger>
      <PopoverContent><Calendar selected={value} min={min} max={max} onSelect={(v) => { onValueChange?.(v); setOpen(false); }} /></PopoverContent>
    </Popover>
  );
}

export interface DateRange { from?: string; to?: string }
export function DateRangePicker({ id, value = {}, onValueChange, placeholder = 'Pick a date range', disabled, 'aria-required': _r2, ...aria }: A & { value?: DateRange; onValueChange?: (v: DateRange) => void }) {
  const [open, setOpen] = React.useState(false);
  const pick = (d: string) => {
    if (!value.from || value.to) onValueChange?.({ from: d });
    else if (d < value.from) onValueChange?.({ from: d });
    else { onValueChange?.({ from: value.from, to: d }); setOpen(false); }
  };
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button id={id} type="button" disabled={disabled} className={cn(controlBase, 'flex items-center justify-between gap-2 text-left', !value.from && 'text-text-secondary')} {...aria}>
          <span>{value.from ? `${fmt(value.from)}${value.to ? ` - ${fmt(value.to)}` : ' - ...'}` : placeholder}</span><CalendarDays className="size-4 text-text-secondary" aria-hidden />
        </button>
      </PopoverTrigger>
      <PopoverContent><Calendar rangeStart={value.from} rangeEnd={value.to} onSelect={pick} /><p className="mt-2 text-support text-text-secondary">{!value.from || value.to ? 'Select start date' : 'Select end date'}</p></PopoverContent>
    </Popover>
  );
}

const pad = (n: number) => String(n).padStart(2, '0');
/** value is 24h "HH:mm". */
export function TimePicker({ id, value, onValueChange, placeholder = 'Pick a time', disabled, 'aria-required': _r3, ...aria }: A & { value?: string; onValueChange?: (v: string) => void }) {
  const [h, m] = (value ?? '').split(':').map(Number);
  const set = (nh: number, nm: number) => onValueChange?.(`${pad(nh)}:${pad(nm)}`);
  const label = value ? `${pad(((h + 11) % 12) + 1)}:${pad(m)} ${h >= 12 ? 'PM' : 'AM'}` : '';
  const col = (items: number[], cur: number | undefined, on: (n: number) => void, name: string) => (
    <ul aria-label={name} className="h-48 w-14 overflow-y-auto">
      {items.map((n) => <li key={n}><button type="button" onClick={() => on(n)} aria-pressed={cur === n} className={cn('w-full rounded-control py-1.5 text-sm tabular hover:bg-primary-soft', cur === n && 'bg-primary font-semibold text-primary-foreground hover:bg-primary-hover')}>{pad(n)}</button></li>)}
    </ul>
  );
  return (
    <Popover>
      <PopoverTrigger asChild>
        <button id={id} type="button" disabled={disabled} className={cn(controlBase, 'flex items-center justify-between gap-2 text-left', !value && 'text-text-secondary')} {...aria}>
          <span className="tabular">{value ? label : placeholder}</span><Clock className="size-4 text-text-secondary" aria-hidden />
        </button>
      </PopoverTrigger>
      <PopoverContent className="flex gap-2 p-2">
        {col(Array.from({ length: 24 }, (_, i) => i), h, (n) => set(n, m || 0), 'Hours')}
        {col(Array.from({ length: 12 }, (_, i) => i * 5), m, (n) => set(h || 0, n), 'Minutes')}
      </PopoverContent>
    </Popover>
  );
}
