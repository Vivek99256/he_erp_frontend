'use client';
import * as React from 'react';
import Link from 'next/link';
import { MoreHorizontal } from 'lucide-react';
import type { MenuItem } from '@/types';
import { cn } from '@/lib/utils';
import { iconFor } from './icon-map';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { useMediaQuery } from '@/hooks/use-media-query';

export type NavVariant = 'l1' | 'l2' | 'l3';
export interface NavEntry extends MenuItem { navHref?: string }

const itemClass: Record<NavVariant, (a: boolean) => string> = {
  l1: (a) => cn('relative flex h-10 items-center gap-2 rounded-control px-3 text-nav transition-colors duration-nav hover:bg-primary-soft/70', a ? 'text-primary after:absolute after:inset-x-3 after:bottom-0 after:h-[0.1875rem] after:rounded-t-full after:bg-primary' : 'text-text-secondary hover:text-primary'),
  l2: (a) => cn('flex h-8 items-center gap-1.5 rounded-control border px-3 text-nav transition-colors duration-nav', a ? 'border-primary/15 bg-primary-soft text-primary' : 'border-transparent text-text-secondary hover:bg-primary-soft/60 hover:text-primary'),
  l3: (a) => cn('flex h-7 items-center gap-1.5 rounded-full border px-3 text-[0.8125rem] font-semibold transition-colors duration-nav', a ? 'border-primary bg-primary text-primary-foreground shadow-card' : 'border-border bg-surface text-text-secondary hover:border-sky hover:text-primary'),
};

/**
 * Horizontal navigation row. Desktop: items that don't fit collapse into a "More" dropdown.
 * Mobile/tablet: the row scrolls horizontally. Left/Right/Home/End move focus between items.
 */
export function OverflowNav({ items, activeId, variant, label, hrefFor, staggerIn, asButton, onItemClick }: {
  items: NavEntry[]; activeId?: string; variant: NavVariant; label: string; hrefFor?: (i: NavEntry) => string; staggerIn?: boolean;
  /** Render items as buttons (no navigation), e.g. level 1 only reveals level 2. */
  asButton?: boolean;
  onItemClick?: (i: NavEntry, e: React.MouseEvent) => void;
}) {
  const wide = useMediaQuery('(min-width: 900px)');
  const wrapRef = React.useRef<HTMLDivElement>(null);
  const measureRef = React.useRef<HTMLDivElement>(null);
  const [visible, setVisible] = React.useState(items.length);
  const gap = variant === 'l1' ? 4 : 6;

  React.useLayoutEffect(() => {
    if (!wide) { setVisible(items.length); return; }
    const calc = () => {
      const W = wrapRef.current?.clientWidth ?? 0;
      const kids = Array.from(measureRef.current?.children ?? []) as HTMLElement[];
      const widths = kids.map((k) => k.offsetWidth);
      const total = widths.reduce((a, b) => a + b + gap, 0);
      if (total <= W) { setVisible(items.length); return; }
      let used = 56; let n = 0;
      for (const w of widths) { if (used + w + gap > W) break; used += w + gap; n++; }
      setVisible(Math.max(1, n));
    };
    calc();
    const ro = new ResizeObserver(calc);
    if (wrapRef.current) ro.observe(wrapRef.current);
    return () => ro.disconnect();
  }, [items, wide, gap]);

  // Keep the active item visible: swap it into the last visible slot.
  let shown = items; let hidden: NavEntry[] = [];
  if (wide && visible < items.length) {
    shown = items.slice(0, visible); hidden = items.slice(visible);
    const ai = hidden.findIndex((i) => i.id === activeId);
    if (ai >= 0) { const act = hidden[ai]; hidden = [shown[shown.length - 1], ...hidden.filter((_, j) => j !== ai)]; shown = [...shown.slice(0, -1), act]; }
  }

  React.useEffect(() => {
    if (wide) return;
    wrapRef.current?.querySelector('[aria-current="page"], [aria-expanded="true"]')?.scrollIntoView({ inline: 'center', block: 'nearest', behavior: 'smooth' });
  }, [activeId, wide]);

  const onKeyDown = (e: React.KeyboardEvent) => {
    const links = Array.from(wrapRef.current?.querySelectorAll<HTMLElement>('[data-nav-item]') ?? []);
    const i = links.indexOf(document.activeElement as HTMLElement);
    if (i < 0) return;
    const to = e.key === 'ArrowRight' ? i + 1 : e.key === 'ArrowLeft' ? i - 1 : e.key === 'Home' ? 0 : e.key === 'End' ? links.length - 1 : null;
    if (to === null) return;
    e.preventDefault(); links[(to + links.length) % links.length]?.focus();
  };

  const render = (i: NavEntry, idx: number) => {
    const Icon = i.icon ? iconFor(i.icon) : undefined;
    const active = i.id === activeId;
    const cls = cn(itemClass[variant](active), 'shrink-0 whitespace-nowrap', staggerIn && 'animate-row-in');
    const style = staggerIn ? { animationDelay: `${Math.min(idx, 8) * 45 + 120}ms` } : undefined;
    const inner = <>{Icon && <Icon size={variant === 'l1' ? 18 : variant === 'l2' ? 16 : 14} aria-hidden />}{i.label}</>;
    return asButton ? (
      <button key={i.id} type="button" data-nav-item aria-expanded={active} onClick={(e) => onItemClick?.(i, e)} className={cls} style={style}>{inner}</button>
    ) : (
      <Link key={i.id} href={hrefFor?.(i) ?? i.href} data-nav-item aria-current={active ? 'page' : undefined} onClick={(e) => onItemClick?.(i, e)} className={cls} style={style}>{inner}</Link>
    );
  };

  return (
    <nav aria-label={label} className="relative min-w-0 flex-1 overflow-x-clip">
      <div ref={wrapRef} onKeyDown={onKeyDown} className={cn('flex items-center', wide ? 'overflow-hidden' : 'no-scrollbar overflow-x-auto')} style={{ gap }}>
        {shown.map(render)}
        {hidden.length > 0 && (
          <DropdownMenu>
            <DropdownMenuTrigger className={cn(itemClass[variant](false), 'shrink-0')} aria-label={`More ${label}`}><MoreHorizontal size={16} aria-hidden />More</DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              {hidden.map((i) => asButton
                ? <DropdownMenuItem key={i.id} onSelect={() => onItemClick?.(i, undefined as unknown as React.MouseEvent)}>{i.label}</DropdownMenuItem>
                : <DropdownMenuItem key={i.id} asChild><Link href={hrefFor?.(i) ?? i.href} onClick={(e) => onItemClick?.(i, e)}>{i.label}</Link></DropdownMenuItem>)}
            </DropdownMenuContent>
          </DropdownMenu>
        )}
      </div>
      {/* hidden measuring row */}
      <div ref={measureRef} aria-hidden className="pointer-events-none invisible absolute left-0 top-0 -z-10 flex h-0 overflow-hidden" style={{ gap }}>
        {items.map((i) => { const Icon = i.icon ? iconFor(i.icon) : undefined; return <span key={i.id} className={cn(itemClass[variant](false), 'shrink-0 whitespace-nowrap')} tabIndex={-1}>{Icon && <Icon size={variant === 'l1' ? 18 : variant === 'l2' ? 16 : 14} />}{i.label}</span>; })}
      </div>
    </nav>
  );
}
