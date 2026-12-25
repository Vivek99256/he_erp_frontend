'use client';
import * as React from 'react';
import Link from 'next/link';
import { ChevronRight, Settings2 } from 'lucide-react';
import { useMenu } from '@/hooks/use-menu';
import { useSession } from '@/hooks/use-session';
import { useUIStore } from '@/stores/ui-store';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { iconFor } from './icon-map';
import { rightGroupIcon } from '@/lib/live-menu';
import { cn } from '@/lib/utils';

/**
 * Master menus of the current level 2 menu (old ERP: the right-hand menu, Laravel rightside_menumaster), as a "Master setup"
 * button at the end of the modules row. It opens a panel under the button: groups on the left, their pages on the right.
 * Never opens by itself; the user opens it when they want it. Live menus only.
 */
export function MasterSetupMenu() {
  const { data } = useSession(); const { items, pathname } = useMenu();
  const l2Id = useUIStore((s) => s.rightL2); const open = useUIStore((s) => s.rightOpen); const setOpen = useUIStore((s) => s.setRightOpen);
  const groups = (l2Id && data?.rightMenus?.[l2Id]) || [];
  const l2 = l2Id ? items.find((i) => i.id === l2Id) : undefined;
  const [pick, setPick] = React.useState<number | null>(null);
  React.useEffect(() => { setPick(null); }, [l2Id]);
  React.useEffect(() => { setOpen(false); }, [pathname, setOpen]); // closes after a page is chosen
  if (!data?.live || groups.length === 0) return null;

  const cur = groups.find((g) => g.id === pick) ?? groups[0];
  const here = (id: number) => pathname === `/m/${id}`;
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button type="button" aria-label="Master setup" className="no-print my-1 ml-2 flex h-8 shrink-0 items-center gap-1.5 rounded-control border border-border bg-background px-3 text-nav text-text-secondary transition-colors duration-nav hover:border-sky hover:text-primary data-[state=open]:border-primary/20 data-[state=open]:bg-primary-soft data-[state=open]:text-primary">
          <Settings2 className="size-4" aria-hidden />Master setup
        </button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-[min(40rem,94vw)] p-0">
        <div className="border-b border-border px-4 py-2.5 text-sm"><span className="font-semibold text-text-primary">{l2?.label ?? 'Master'}</span><span className="text-text-secondary"> · master setup</span></div>
        <div className="flex max-h-[min(26rem,70vh)] min-h-48">
          <div role="tablist" aria-orientation="vertical" aria-label="Master groups" className="w-48 shrink-0 space-y-0.5 overflow-y-auto border-r border-border bg-background p-2">
            {groups.map((g) => {
              const Icon = iconFor(rightGroupIcon(g)); const active = cur.id === g.id;
              return (
                <button key={g.id} role="tab" aria-selected={active} type="button" onClick={() => setPick(g.id)}
                  className={cn('flex w-full items-center gap-2 rounded-control px-2.5 py-2 text-left text-[0.8125rem] font-medium transition-colors duration-nav', active ? 'bg-primary-soft text-primary' : 'text-text-secondary hover:bg-primary-soft/60 hover:text-primary')}>
                  <Icon className="size-4 shrink-0" aria-hidden /><span className="min-w-0 flex-1 leading-snug">{g.name}</span>
                </button>
              );
            })}
          </div>
          <ul key={cur.id} role="tabpanel" aria-label={cur.name} className="grid flex-1 content-start gap-x-2 overflow-y-auto p-2 sm:grid-cols-2">
            {cur.children.map((c, idx) => (
              <li key={`${c.id}-${idx}`}>
                <Link href={`/m/${c.id}`} aria-current={here(c.id) ? 'page' : undefined} className={cn('flex items-center gap-1.5 rounded-control px-2.5 py-2 text-[0.8125rem] hover:bg-primary-soft/60 hover:text-primary', here(c.id) ? 'bg-primary-soft font-semibold text-primary' : 'text-text-primary')}>
                  <ChevronRight className="size-3.5 shrink-0 text-subtle" aria-hidden /><span className="leading-snug">{c.name}</span>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </PopoverContent>
    </Popover>
  );
}
