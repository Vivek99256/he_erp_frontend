'use client';
import * as React from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Skeleton } from '@/components/ui/skeleton';
import { OverflowNav, type NavEntry } from './overflow-nav';
import { useMenu } from '@/hooks/use-menu';
import { useUIStore } from '@/stores/ui-store';

/**
 * Level 1 (modules, underline) -> Level 2 (submenus, soft tabs) -> Level 3 (operations, pills). Sidebar-free.
 * Progressive: only level 1 shows at first. Clicking a module opens its submenus, clicking a submenu opens its
 * operations (and goes to its first one). Moving by any other route (breadcrumb, search) opens the rows to match.
 */
export function ThreeLevelNav() {
  const { nav, items, isLoading, pathname } = useMenu();
  const reduce = useUIStore((s) => s.reduceMotion);
  const [open1, setOpen1] = React.useState<string | null>(null);
  const [open2, setOpen2] = React.useState<string | null>(null);

  // When the route changes (breadcrumb, search, a link in a page), open the rows to match where the user landed.
  // The first load is left alone: only the modules row shows until the user clicks.
  const prevPath = React.useRef(pathname);
  React.useEffect(() => {
    if (prevPath.current === pathname) return;
    prevPath.current = pathname;
    setOpen1(nav.active1?.id ?? null);
    setOpen2(nav.active2?.id ?? null);
  }, [pathname, nav.active1?.id, nav.active2?.id]);

  if (isLoading && items.length === 0) {
    return <div className="space-y-2 px-4 py-2 md:px-6"><Skeleton className="h-8 w-full max-w-3xl" /><Skeleton className="h-6 w-full max-w-xl" /></div>;
  }

  const byOrder = (a: NavEntry, b: NavEntry) => a.order - b.order;
  const l1Open = nav.l1.find((i) => i.id === open1);
  const l2Items = l1Open ? items.filter((i) => i.parentId === l1Open.id).sort(byOrder) : [];
  const l2Open = l2Items.find((i) => i.id === open2);
  const l3Items = l2Open ? items.filter((i) => i.parentId === l2Open.id).sort(byOrder) : [];

  const onL1 = (i: NavEntry) => { if (open1 === i.id) { setOpen1(null); setOpen2(null); } else { setOpen1(i.id); setOpen2(null); } };
  const onL2 = (i: NavEntry, e: React.MouseEvent) => {
    if (open2 === i.id) { e?.preventDefault(); setOpen2(null); return; } // second click folds the operations away
    setOpen2(i.id);
  };

  const ease = [0.22, 1, 0.36, 1] as const;
  // A row opens like a drawer: height 0 -> auto, then its items slide in one after another.
  const drawer = reduce ? {} : {
    initial: { height: 0, opacity: 0 },
    animate: { height: 'auto', opacity: 1, transition: { height: { duration: 0.32, ease }, opacity: { duration: 0.2, delay: 0.05 } } },
    exit: { height: 0, opacity: 0, transition: { duration: 0.14, ease: 'easeIn' as const } },
  };

  return (
    <div>
      <div className="border-b border-border bg-surface px-2 md:px-4">
        <div className="mx-auto flex max-w-[2200px]">
          <OverflowNav variant="l1" label="Main modules" items={nav.l1} asButton activeId={open1 ?? nav.active1?.id} onItemClick={onL1} />
        </div>
      </div>
      <AnimatePresence mode="wait" initial={false}>
        {l2Items.length > 0 && l1Open && (
          <motion.div key={`l2-${l1Open.id}`} {...drawer} className="overflow-hidden border-b border-border bg-surface px-4 md:px-6">
            <div className="mx-auto flex max-w-[2200px] py-1.5">
              <OverflowNav variant="l2" staggerIn label={`${l1Open.label} submenus`} items={l2Items} activeId={open2 ?? (nav.active1?.id === l1Open.id ? nav.active2?.id : undefined)} onItemClick={onL2} />
            </div>
          </motion.div>
        )}
      </AnimatePresence>
      <AnimatePresence mode="wait" initial={false}>
        {l3Items.length > 0 && l2Open && (
          <motion.div key={`l3-${l2Open.id}`} {...drawer} className="overflow-hidden border-b border-border bg-background px-4 md:px-6">
            <div className="mx-auto flex max-w-[2200px] py-1.5">
              <OverflowNav variant="l3" staggerIn label={`${l2Open.label} operations`} items={l3Items} activeId={nav.active2?.id === l2Open.id ? nav.active3?.id : undefined} />
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
