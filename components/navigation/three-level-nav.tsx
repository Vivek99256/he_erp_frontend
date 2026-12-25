'use client';
import * as React from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { useRouter } from 'next/navigation';
import { Skeleton } from '@/components/ui/skeleton';
import { OverflowNav, type NavEntry } from './overflow-nav';
import { useMenu } from '@/hooks/use-menu';
import { categoryMenuItems, categoryNavId } from '@/lib/categories';
import { MasterSetupMenu } from './master-setup-menu';
import { useUIStore } from '@/stores/ui-store';

/**
 * 3-level navigation:
 * - On Dashboard (/overview/dashboard/*): Level 1 module bar is shown inline by default; clicking a module
 *   opens Level 2 -> Level 3 as a floating overlay beneath it.
 * - On all other pages: Level 1-3 stay collapsed by default (0px height) and open as a floating overlay
 *   when toggled from the Modules button in AppHeader or "[Submenu v]" in the workspace bar.
 */
export function ThreeLevelNav() {
  const { nav, items: allItems, isLoading, pathname, main } = useMenu();
  const reduce = useUIStore((s) => s.reduceMotion);
  const setRightL2 = useUIStore((s) => s.setRightL2); const setRightOpen = useUIStore((s) => s.setRightOpen);
  const navOpen = useUIStore((s) => s.navOpen); const setNavOpen = useUIStore((s) => s.setNavOpen);
  const open1 = useUIStore((s) => s.menuOpen1); const setOpen1 = useUIStore((s) => s.setMenuOpen1);
  const open2 = useUIStore((s) => s.sideL2); const setOpen2 = useUIStore((s) => s.setSideL2);
  const router = useRouter();
  const rootRef = React.useRef<HTMLDivElement>(null);

  const items = main ?? allItems;
  const dashboardItem: NavEntry = { id: 'dashboard', parentId: null, level: 1, label: 'Dashboard', icon: 'LayoutDashboard', href: '/overview/dashboard/executive', order: -1 };
  // Hide top-level "Reports" from the Level 1 bar while keeping its items in `items` so each module's Reports tab still receives its rights-filtered reports.
  const visibleL1 = items.filter((i) => i.level === 1 && !/^reports?$/i.test(i.label.trim()));
  const l1List = React.useMemo(() => (main ? [dashboardItem, ...visibleL1] : visibleL1).sort((a, b) => a.order - b.order), [main, items]);
  const onDashboard = pathname.startsWith('/overview/dashboard');

  const lastId = nav.trail[nav.trail.length - 1]?.id;
  const onMasterPage = !!main && !!lastId && !main.some((i) => i.id === lastId);
  React.useEffect(() => { if (!onMasterPage) setRightL2(nav.active2?.id ?? null); }, [nav.active2?.id, onMasterPage, setRightL2]);

  // Collapse any open drawer/overlay whenever the route changes.
  const prevPath = React.useRef(pathname);
  React.useEffect(() => {
    if (prevPath.current === pathname) return;
    prevPath.current = pathname;
    setNavOpen(false);
    setOpen1(null);
    setOpen2(null);
  }, [pathname, setNavOpen, setOpen1, setOpen2]);

  // Close the open overlay or Level 2/3 dropdown on Escape or clicking outside.
  React.useEffect(() => {
    if (!navOpen && !open1) return;
    const closeAll = () => {
      setNavOpen(false);
      setOpen1(null);
      setOpen2(null);
    };
    const onPointerDown = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      if (!target) return;
      if (rootRef.current?.contains(target)) return;
      if (target.closest('[data-nav-toggle], [data-radix-popper-content-wrapper], [role="menu"]')) return;
      closeAll();
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeAll();
    };
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [navOpen, open1, setNavOpen, setOpen1, setOpen2]);

  const byOrder = (a: NavEntry, b: NavEntry) => a.order - b.order;
  const l1Open = l1List.find((i) => i.id === open1);
  const l2Items = l1Open ? items.filter((i) => i.parentId === l1Open.id).sort(byOrder) : [];
  const l2Open = l2Items.find((i) => i.id === open2);
  const hasKids = (i: NavEntry) => items.some((c) => c.parentId === i.id);
  const l3Items = l2Open && hasKids(l2Open) ? categoryMenuItems(l2Open.id) : [];

  const onL1 = (i: NavEntry) => {
    setRightOpen(false);
    if (!hasKids(i)) {
      setNavOpen(false);
      setOpen1(null);
      setOpen2(null);
      router.push(i.href);
      return;
    }
    if (open1 === i.id) {
      setOpen1(null);
      setOpen2(null);
    } else {
      setOpen1(i.id);
      setOpen2(nav.active1?.id === i.id ? nav.active2?.id ?? null : null);
    }
  };

  const onL2 = (i: NavEntry, e?: React.MouseEvent) => {
    setRightL2(i.id);
    if (!hasKids(i)) {
      setNavOpen(false);
      setOpen1(null);
      setOpen2(null);
      return;
    }
    e?.preventDefault();
    const opening = !e || open2 !== i.id;
    setOpen2(opening ? i.id : null);
    setRightOpen(false);
  };

  const onL3 = () => {
    setNavOpen(false);
    setOpen1(null);
    setOpen2(null);
  };

  const activeL3Id =
    l2Open && nav.active2?.id === l2Open.id && nav.activeCategory
      ? categoryNavId(l2Open.id, nav.activeCategory)
      : undefined;

  const ease = [0.22, 1, 0.36, 1] as const;
  const drawer = reduce ? {} : {
    initial: { opacity: 0, y: -6 },
    animate: { opacity: 1, y: 0, transition: { duration: 0.18, ease } },
    exit: { opacity: 0, y: -4, transition: { duration: 0.12, ease: 'easeIn' as const } },
  };

  const l1Bar = isLoading && allItems.length === 0 ? (
    <div className="space-y-2 border-b border-border bg-surface px-4 py-2 md:px-6">
      <Skeleton className="h-7 w-full max-w-3xl" />
    </div>
  ) : (
    <div className="border-b border-border bg-surface px-2 md:px-4">
      <div className="mx-auto flex max-w-[137.5rem]">
        <div className="min-w-0 flex-1">
          <OverflowNav
            variant="l1"
            label="Main modules"
            items={l1List}
            asButton
            activeId={open1 ?? (onDashboard ? 'dashboard' : nav.active1?.id)}
            onItemClick={onL1}
          />
        </div>
        <MasterSetupMenu />
      </div>
    </div>
  );

  const l23Drawer = l2Items.length > 0 && l1Open && (
    <>
      <div className="border-b border-border/70 px-4 md:px-6">
        <div className="mx-auto flex max-w-[137.5rem] py-1.5">
          <OverflowNav
            variant="l2"
            staggerIn
            label={`${l1Open.label} submenus`}
            items={l2Items}
            activeId={open2 ?? (nav.active1?.id === l1Open.id ? nav.active2?.id : undefined)}
            onItemClick={onL2}
          />
        </div>
      </div>
      {l3Items.length > 0 && l2Open && (
        <div className="bg-background/90 px-4 md:px-6">
          <div className="mx-auto flex max-w-[137.5rem] py-1.5">
            <OverflowNav
              variant="l3"
              staggerIn
              label={`${l2Open.label} categories`}
              items={l3Items}
              activeId={activeL3Id}
              onItemClick={onL3}
            />
          </div>
        </div>
      )}
    </>
  );

  if (onDashboard) {
    return (
      <div ref={rootRef} className="relative">
        {l1Bar}
        <AnimatePresence mode="wait" initial={false}>
          {l2Items.length > 0 && l1Open && (
            <motion.div
              key={`dash-drawer-${l1Open.id}`}
              {...drawer}
              className="absolute inset-x-0 top-full z-40 border-b border-border bg-surface shadow-overlay"
            >
              {l23Drawer}
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    );
  }

  return (
    <div ref={rootRef} className="relative">
      <AnimatePresence mode="wait" initial={false}>
        {navOpen && (
          <motion.div
            key="nav-overlay"
            {...drawer}
            className="absolute inset-x-0 top-0 z-40 border-b border-border bg-surface shadow-overlay"
          >
            {l1Bar}
            {l23Drawer}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
