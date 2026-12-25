'use client';
import * as React from 'react';
import { ChevronLeft, ChevronRight, LayoutList } from 'lucide-react';
import { cn } from '@/lib/utils';

export interface TabStripItem {
  id: string;
  label: string;
  disabled?: boolean;
}

/**
 * One-line scrollable pill tab strip using he_erp_frontend design tokens:
 * left/right scroll buttons appear only when the strip overflows, active tab stays centered,
 * and an "All (N)" menu lets the user jump to any tab in one click.
 */
export function ScrollableTabStrip({
  items,
  activeId,
  onSelect,
  embedded = false,
}: {
  items: TabStripItem[];
  activeId: string | null;
  onSelect: (id: string) => void;
  embedded?: boolean;
}) {
  const scroller = React.useRef<HTMLDivElement | null>(null);
  const menuRoot = React.useRef<HTMLDivElement | null>(null);
  const [edges, setEdges] = React.useState({ left: false, right: false });
  const [menuOpen, setMenuOpen] = React.useState(false);

  const measure = React.useCallback(() => {
    const node = scroller.current;
    if (!node) return;
    setEdges({
      left: node.scrollLeft > 4,
      right: node.scrollLeft + node.clientWidth < node.scrollWidth - 4,
    });
  }, []);

  React.useEffect(() => {
    const node = scroller.current;
    if (!node) return;
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(node);
    return () => observer.disconnect();
  }, [measure, items.length]);

  React.useEffect(() => {
    if (!activeId) return;
    const node = scroller.current?.querySelector<HTMLElement>(`[data-tab-id="${CSS.escape(activeId)}"]`);
    node?.scrollIntoView({ inline: 'center', block: 'nearest', behavior: 'smooth' });
  }, [activeId]);

  React.useEffect(() => {
    if (!menuOpen) return;
    const close = (event: MouseEvent) => {
      if (!menuRoot.current?.contains(event.target as Node)) setMenuOpen(false);
    };
    const escape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setMenuOpen(false);
    };
    document.addEventListener('mousedown', close);
    document.addEventListener('keydown', escape);
    return () => {
      document.removeEventListener('mousedown', close);
      document.removeEventListener('keydown', escape);
    };
  }, [menuOpen]);

  const nudge = (direction: -1 | 1) => {
    const node = scroller.current;
    if (!node) return;
    node.scrollBy({ left: direction * node.clientWidth * 0.6, behavior: 'smooth' });
  };

  const hasOverflow = edges.left || edges.right;
  const arrowCls =
    'flex size-8 shrink-0 items-center justify-center rounded-control border border-border bg-surface text-text-secondary transition-colors duration-nav hover:border-sky hover:text-primary disabled:cursor-default disabled:opacity-35 disabled:hover:border-border disabled:hover:text-text-secondary';

  return (
    <div
      className={cn(
        'flex items-center gap-2',
        embedded
          ? 'bg-background/70 px-4 py-2.5'
          : 'rounded-card border border-border bg-surface px-3 py-2 shadow-card',
      )}
    >
      {hasOverflow && (
        <button type="button" className={arrowCls} disabled={!edges.left} onClick={() => nudge(-1)} aria-label="Scroll tabs left">
          <ChevronLeft className="size-4" aria-hidden />
        </button>
      )}

      <div
        ref={scroller}
        onScroll={measure}
        role="tablist"
        aria-label="Category screens"
        className="no-scrollbar flex min-w-0 flex-1 items-center gap-1.5 overflow-x-auto"
      >
        {items.map((item) => {
          const isActive = item.id === activeId;
          return (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={isActive}
              data-tab-id={item.id}
              disabled={item.disabled}
              onClick={() => onSelect(item.id)}
              className={cn(
                'inline-flex h-8 shrink-0 items-center whitespace-nowrap rounded-control px-3.5 text-[0.8125rem] font-semibold transition-all duration-nav disabled:cursor-not-allowed disabled:text-text-muted',
                isActive
                  ? 'bg-primary text-primary-foreground shadow-card'
                  : 'border border-transparent bg-surface/80 text-text-secondary hover:border-border hover:bg-surface hover:text-navy',
              )}
            >
              {item.label}
            </button>
          );
        })}
      </div>

      {hasOverflow && (
        <button type="button" className={arrowCls} disabled={!edges.right} onClick={() => nudge(1)} aria-label="Scroll tabs right">
          <ChevronRight className="size-4" aria-hidden />
        </button>
      )}

      <div ref={menuRoot} className="relative shrink-0 border-l border-border pl-2">
        <button
          type="button"
          onClick={() => setMenuOpen((open) => !open)}
          aria-expanded={menuOpen}
          className="inline-flex h-8 items-center gap-1.5 rounded-control border border-border bg-surface px-2.5 text-[0.8125rem] font-semibold text-foreground transition-colors duration-nav hover:border-sky hover:text-primary"
        >
          <LayoutList className="size-3.5 text-text-secondary" aria-hidden />
          <span>All</span>
          <span className="rounded bg-primary-soft px-1.5 py-0.5 text-[0.6875rem] font-semibold leading-none tabular text-primary">
            {items.length}
          </span>
        </button>

        {menuOpen && (
          <div className="absolute right-0 top-full z-30 mt-2 max-h-[70vh] w-72 overflow-y-auto rounded-card border border-border bg-surface p-1.5 shadow-overlay">
            {items.map((item) => {
              const isActive = item.id === activeId;
              return (
                <button
                  key={item.id}
                  type="button"
                  disabled={item.disabled}
                  onClick={() => {
                    setMenuOpen(false);
                    onSelect(item.id);
                  }}
                  className={cn(
                    'flex w-full items-center justify-between gap-3 rounded-control px-3 py-2 text-left text-[0.8125rem] font-medium transition-colors duration-nav disabled:cursor-not-allowed disabled:text-text-muted',
                    isActive ? 'bg-primary-soft font-semibold text-primary' : 'text-foreground hover:bg-primary-soft/50 hover:text-primary',
                  )}
                >
                  <span className="truncate">{item.label}</span>
                  {isActive && <span className="size-1.5 shrink-0 rounded-full bg-primary" />}
                </button>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
