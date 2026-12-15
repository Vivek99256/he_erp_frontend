'use client';
import * as React from 'react';
import { Check, ChevronsUpDown, X } from 'lucide-react';
import { cn } from '@/lib/utils';
import { controlBase } from './field';
import { Popover, PopoverContent, PopoverTrigger } from './popover';
import type { Option } from './select';

interface BaseProps { id?: string; options: Option[]; placeholder?: string; disabled?: boolean; 'aria-invalid'?: boolean; 'aria-describedby'?: string; searchPlaceholder?: string; emptyText?: string }

function List({ options, selected, onPick, searchPlaceholder, emptyText }: { options: Option[]; selected: string[]; onPick: (v: string) => void; searchPlaceholder?: string; emptyText?: string }) {
  const [q, setQ] = React.useState('');
  const [hi, setHi] = React.useState(0);
  const filtered = options.filter((o) => o.label.toLowerCase().includes(q.toLowerCase()));
  const onKey = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown') { e.preventDefault(); setHi((h) => Math.min(filtered.length - 1, h + 1)); }
    if (e.key === 'ArrowUp') { e.preventDefault(); setHi((h) => Math.max(0, h - 1)); }
    if (e.key === 'Enter' && filtered[hi]) { e.preventDefault(); onPick(filtered[hi].value); }
  };
  return (
    <div onKeyDown={onKey}>
      <input autoFocus value={q} onChange={(e) => { setQ(e.target.value); setHi(0); }} placeholder={searchPlaceholder ?? 'Search...'} aria-label="Search options"
        className="mb-2 h-9 w-full rounded-control border border-border px-3 text-sm outline-none placeholder:text-text-muted focus-visible:border-primary focus-visible:ring-2 focus-visible:ring-primary/30" />
      <ul role="listbox" aria-multiselectable className="max-h-56 overflow-y-auto">
        {filtered.length === 0 && <li className="px-3 py-6 text-center text-sm text-text-secondary">{emptyText ?? 'No results found'}</li>}
        {filtered.map((o, i) => {
          const on = selected.includes(o.value);
          return (
            <li key={o.value} role="option" aria-selected={on} onMouseEnter={() => setHi(i)} onClick={() => onPick(o.value)}
              className={cn('flex cursor-pointer items-center gap-2 rounded-control px-2.5 py-2 text-sm', i === hi && 'bg-primary-soft text-primary')}>
              <Check className={cn('size-4 text-primary', !on && 'invisible')} aria-hidden />{o.label}
            </li>
          );
        })}
      </ul>
    </div>
  );
}

/** Searchable single-select combobox. */
export function Combobox({ id, value, onValueChange, options, placeholder = 'Select...', disabled, ...rest }: BaseProps & { value?: string; onValueChange?: (v: string) => void }) {
  const [open, setOpen] = React.useState(false);
  const { searchPlaceholder, emptyText, ...aria } = rest;
  const current = options.find((o) => o.value === value);
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button id={id} type="button" role="combobox" aria-expanded={open} disabled={disabled} className={cn(controlBase, 'flex items-center justify-between gap-2 text-left', !current && 'text-text-secondary')} {...aria}>
          <span className="truncate">{current?.label ?? placeholder}</span><ChevronsUpDown className="size-4 shrink-0 text-text-secondary" aria-hidden />
        </button>
      </PopoverTrigger>
      <PopoverContent className="w-[var(--radix-popover-trigger-width)] p-2">
        <List options={options} selected={value ? [value] : []} searchPlaceholder={searchPlaceholder} emptyText={emptyText} onPick={(v) => { onValueChange?.(v); setOpen(false); }} />
      </PopoverContent>
    </Popover>
  );
}

/** Multi-select with removable chips. */
export function MultiSelect({ id, value = [], onValueChange, options, placeholder = 'Select...', disabled, ...rest }: BaseProps & { value?: string[]; onValueChange?: (v: string[]) => void }) {
  const { searchPlaceholder, emptyText, ...aria } = rest;
  const toggle = (v: string) => onValueChange?.(value.includes(v) ? value.filter((x) => x !== v) : [...value, v]);
  return (
    <Popover>
      <PopoverTrigger asChild>
        <button id={id} type="button" role="combobox" aria-expanded="false" disabled={disabled} className={cn(controlBase, 'flex h-auto min-h-10 flex-wrap items-center gap-1.5 py-1.5 text-left group-data-[density=compact]/form:h-auto group-data-[density=compact]/form:min-h-8')} {...aria}>
          {value.length === 0 && <span className="text-text-secondary">{placeholder}</span>}
          {value.map((v) => (
            <span key={v} className="inline-flex items-center gap-1 rounded-full bg-primary-soft py-0.5 pl-2.5 pr-1 text-support font-medium text-primary">
              {options.find((o) => o.value === v)?.label}
              <span role="button" tabIndex={0} aria-label={`Remove ${v}`} onClick={(e) => { e.stopPropagation(); toggle(v); }} onKeyDown={(e) => { if (e.key === 'Enter') { e.stopPropagation(); toggle(v); } }} className="-my-1 flex size-6 items-center justify-center rounded-full hover:bg-primary/20"><X className="size-3" /></span>
            </span>
          ))}
          <ChevronsUpDown className="ml-auto size-4 shrink-0 text-text-secondary" aria-hidden />
        </button>
      </PopoverTrigger>
      <PopoverContent className="w-[var(--radix-popover-trigger-width)] p-2"><List options={options} selected={value} searchPlaceholder={searchPlaceholder} emptyText={emptyText} onPick={toggle} /></PopoverContent>
    </Popover>
  );
}
