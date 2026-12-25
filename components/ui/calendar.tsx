'use client';
import * as React from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { cn } from '@/lib/utils';

export const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export const parseISO = (s?: string) => { if (!s) return undefined; const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
const DAYS = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];

interface CalendarProps { selected?: string; rangeStart?: string; rangeEnd?: string; onSelect: (iso: string) => void; markers?: string[]; min?: string; max?: string; className?: string }

/** Accessible month-grid calendar. Arrow keys move focus by day / week. */
export function Calendar({ selected, rangeStart, rangeEnd, onSelect, markers = [], min, max, className }: CalendarProps) {
  const init = parseISO(selected ?? rangeStart) ?? new Date();
  const [view, setView] = React.useState(new Date(init.getFullYear(), init.getMonth(), 1));
  const [focus, setFocus] = React.useState(iso(init));
  const gridRef = React.useRef<HTMLDivElement>(null);
  const first = view.getDay();
  const count = new Date(view.getFullYear(), view.getMonth() + 1, 0).getDate();
  const cells = [...Array(first).fill(null), ...Array.from({ length: count }, (_, i) => new Date(view.getFullYear(), view.getMonth(), i + 1))];
  const today = iso(new Date());
  const move = (days: number) => {
    const d = parseISO(focus)!; d.setDate(d.getDate() + days); setFocus(iso(d));
    setView(new Date(d.getFullYear(), d.getMonth(), 1));
    requestAnimationFrame(() => gridRef.current?.querySelector<HTMLButtonElement>(`[data-iso="${iso(d)}"]`)?.focus());
  };
  const onKey = (e: React.KeyboardEvent) => {
    const m: Record<string, number> = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 };
    if (e.key in m) { e.preventDefault(); move(m[e.key]); }
  };
  return (
    <div className={cn('w-[17.5rem]', className)}>
      <div className="mb-2 flex items-center justify-between">
        <button type="button" aria-label="Previous month" onClick={() => setView(new Date(view.getFullYear(), view.getMonth() - 1, 1))} className="flex size-8 items-center justify-center rounded-control hover:bg-primary-soft"><ChevronLeft className="size-4" /></button>
        <div className="text-sm font-semibold text-navy" aria-live="polite">{view.toLocaleString('en', { month: 'long', year: 'numeric' })}</div>
        <button type="button" aria-label="Next month" onClick={() => setView(new Date(view.getFullYear(), view.getMonth() + 1, 1))} className="flex size-8 items-center justify-center rounded-control hover:bg-primary-soft"><ChevronRight className="size-4" /></button>
      </div>
      <div ref={gridRef} role="group" aria-label="Calendar days" onKeyDown={onKey} className="grid grid-cols-7 gap-y-0.5 text-center">
        {DAYS.map((d) => <div key={d} className="py-1 text-support font-medium text-text-secondary">{d}</div>)}
        {cells.map((d, i) => {
          if (!d) return <div key={`e${i}`} />;
          const k = iso(d);
          const isSel = k === selected || k === rangeStart || k === rangeEnd;
          const inRange = rangeStart && rangeEnd && k > rangeStart && k < rangeEnd;
          const disabled = (min && k < min) || (max && k > max);
          return (
            <button key={k} type="button" data-iso={k} tabIndex={k === focus ? 0 : -1} disabled={!!disabled} aria-pressed={isSel} aria-label={d.toDateString()}
              onClick={() => { setFocus(k); onSelect(k); }}
              className={cn('relative mx-auto flex size-9 items-center justify-center rounded-control text-sm tabular transition-colors hover:bg-primary-soft disabled:opacity-40',
                inRange && 'rounded-none bg-primary-soft text-primary', isSel && 'bg-primary font-semibold text-primary-foreground hover:bg-primary-hover', k === today && !isSel && 'font-bold text-primary ring-1 ring-primary/40')}>
              {d.getDate()}
              {markers.includes(k) && <span className={cn('absolute bottom-1 size-1 rounded-full', isSel ? 'bg-primary-foreground' : 'bg-primary')} aria-hidden />}
            </button>
          );
        })}
      </div>
    </div>
  );
}
