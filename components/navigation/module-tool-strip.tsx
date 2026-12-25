'use client';
import * as React from 'react';
import { createPortal } from 'react-dom';
import { useRouter } from 'next/navigation';
import {
  ChevronDown,
  ChevronRight,
  CirclePlus,
  FileClock,
  GitBranch,
  LifeBuoy,
  Lightbulb,
  Network,
  SlidersHorizontal,
  UserPlus,
  type LucideIcon,
} from 'lucide-react';
import { useMenu } from '@/hooks/use-menu';
import { useSession } from '@/hooks/use-session';
import { useUIStore } from '@/stores/ui-store';
import { MODULE_TOOL_CATEGORIES, categoryHref, type ToolCategoryKey } from '@/lib/categories';
import { cn } from '@/lib/utils';

const TOOL_ICONS: Record<ToolCategoryKey, LucideIcon> = {
  onboarding: UserPlus,
  'process-builder': CirclePlus,
  'master-setup': SlidersHorizontal,
  'help-guide-support': LifeBuoy,
  workflow: GitBranch,
  'audit-trail': FileClock,
  'knowledge-graph': Network,
  recommendation: Lightbulb,
};

/**
 * Collapsible module tool strip (matching lms_k12's ModuleToolStrip), toggled by the chevron
 * arrow next to Academic Year in AppHeader. Shows module-scoped setup & support tools:
 * Onboarding, Process Builder, Master Setup (with dropdown of live rightMenus), Help Guide/Support,
 * Workflow, Audit Trail, Knowledge Graph, and Recommendation.
 */
export function ModuleToolStrip() {
  const router = useRouter();
  const { nav, pathname } = useMenu();
  const { data: session } = useSession();
  const open = useUIStore((s) => s.toolStripOpen);
  const [masterMenuPos, setMasterMenuPos] = React.useState<{ left: number; top: number } | null>(null);
  const panelRef = React.useRef<HTMLDivElement>(null);

  const l2 = nav.active2;
  const masterGroups = (l2 && session?.rightMenus?.[l2.id]) || [];

  React.useEffect(() => {
    setMasterMenuPos(null);
  }, [pathname, open, l2?.id]);

  React.useEffect(() => {
    if (!masterMenuPos) return;
    const close = () => setMasterMenuPos(null);
    const onMouseDown = (event: MouseEvent) => {
      const target = event.target as HTMLElement | null;
      if (panelRef.current?.contains(target as Node) || target?.closest?.('[data-master-tool-toggle]')) return;
      close();
    };
    const onScroll = (event: Event) => {
      const target = event.target as HTMLElement | null;
      if (panelRef.current?.contains(target as Node)) return;
      close();
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') close();
    };
    document.addEventListener('mousedown', onMouseDown);
    document.addEventListener('keydown', onKeyDown);
    window.addEventListener('resize', close);
    document.addEventListener('scroll', onScroll, true);
    return () => {
      document.removeEventListener('mousedown', onMouseDown);
      document.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('resize', close);
      document.removeEventListener('scroll', onScroll, true);
    };
  }, [masterMenuPos]);

  if (!l2) return null;

  const go = (href: string) => {
    setMasterMenuPos(null);
    router.push(href);
  };

  return (
    <div
      aria-hidden={!open}
      className={cn(
        'no-print grid transition-[grid-template-rows,opacity,visibility] duration-300 ease-out',
        open ? 'visible grid-rows-[1fr] opacity-100' : 'invisible grid-rows-[0fr] opacity-0',
      )}
    >
      <div className="min-h-0 overflow-hidden">
        <div className="border-b border-border bg-surface px-4 py-2 md:px-6">
          <div className="no-scrollbar mx-auto flex max-w-[137.5rem] items-center gap-1 overflow-x-auto">
            <span className="flex shrink-0 items-center gap-2 whitespace-nowrap text-xs font-bold uppercase tracking-widest text-primary">
              <span className="size-1.5 rounded-full bg-primary" aria-hidden="true" />
              {l2.label}
            </span>
            <span className="mx-2.5 h-4 w-px shrink-0 bg-border" aria-hidden="true" />

            {MODULE_TOOL_CATEGORIES.map((tool) => {
              const key = tool.key as ToolCategoryKey;
              const Icon = TOOL_ICONS[key];
              const isMaster = key === 'master-setup';
              const href = categoryHref(l2.id, key);
              const isActive = nav.activeCategory === key || pathname.startsWith(href);
              const isMasterOpen = isMaster && masterMenuPos !== null;

              return (
                <button
                  key={key}
                  type="button"
                  data-master-tool-toggle={isMaster ? '' : undefined}
                  aria-haspopup={isMaster ? 'menu' : undefined}
                  aria-expanded={isMaster ? isMasterOpen : undefined}
                  tabIndex={open ? 0 : -1}
                  onClick={(event) => {
                    if (!isMaster) {
                      go(href);
                      return;
                    }
                    if (isMasterOpen) {
                      setMasterMenuPos(null);
                      return;
                    }
                    const rect = event.currentTarget.getBoundingClientRect();
                    setMasterMenuPos({
                      left: Math.max(8, Math.min(rect.left, window.innerWidth - 320)),
                      top: rect.bottom + 8,
                    });
                  }}
                  className={cn(
                    'flex h-8 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-control px-2.5 text-[0.8125rem] font-medium transition-colors duration-nav',
                    isActive || isMasterOpen
                      ? 'bg-primary-soft font-semibold text-primary'
                      : 'text-text-secondary hover:bg-background hover:text-navy',
                  )}
                >
                  <Icon className="size-4 shrink-0" strokeWidth={1.8} aria-hidden />
                  <span>{tool.label}</span>
                  {isMaster && (
                    <ChevronDown
                      className={cn('size-3.5 shrink-0 text-text-muted transition-transform', isMasterOpen && 'rotate-180')}
                      aria-hidden
                    />
                  )}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {masterMenuPos &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            ref={panelRef}
            role="menu"
            className="fixed z-[100] max-h-[min(65vh,440px)] w-80 overflow-y-auto rounded-card border border-border bg-surface p-2 shadow-overlay"
            style={{ left: masterMenuPos.left, top: masterMenuPos.top }}
          >
            <button
              type="button"
              role="menuitem"
              onClick={() => go(categoryHref(l2.id, 'master-setup'))}
              className="flex w-full items-center justify-between rounded-control px-3 py-2 text-left text-[0.8125rem] font-semibold text-primary transition-colors hover:bg-primary-soft"
            >
              <span>Open Master Setup</span>
              <ChevronRight className="size-3.5" aria-hidden />
            </button>

            {masterGroups.length > 0 ? (
              <div className="mt-1.5 space-y-2 border-t border-border pt-2">
                {masterGroups.map((group) => (
                  <div key={group.id}>
                    <p className="px-3 py-1 text-[0.6875rem] font-bold uppercase tracking-wider text-text-muted">
                      {group.name}
                    </p>
                    <div className="space-y-0.5">
                      {group.children.map((child, idx) => (
                        <button
                          key={`${child.id}-${idx}`}
                          type="button"
                          role="menuitem"
                          onClick={() => go(`${categoryHref(l2.id, 'master-setup')}?tab=${child.id}`)}
                          className={cn(
                            'flex w-full items-center gap-2 rounded-control px-3 py-1.5 text-left text-[0.8125rem] font-medium transition-colors',
                            pathname === `/m/${child.id}`
                              ? 'bg-primary-soft font-semibold text-primary'
                              : 'text-foreground hover:bg-primary-soft/60 hover:text-primary',
                          )}
                        >
                          <ChevronRight className="size-3.5 shrink-0 text-text-muted" aria-hidden />
                          <span className="truncate">{child.name}</span>
                        </button>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="mt-1.5 border-t border-border px-3 py-3 text-support text-text-secondary">
                No master setup menus configured for {l2.label}.
              </p>
            )}
          </div>,
          document.body,
        )}
    </div>
  );
}
