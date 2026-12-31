'use client';
import { useEffect, useMemo } from 'react';
import { usePathname } from 'next/navigation';
import { menuConfig } from '@/config/navigation';
import { resolveNav, visibleMenu, type ResolvedNav } from '@/lib/navigation';
import { resolveLiveNav, splitMenus } from '@/lib/live-menu';
import { CATEGORY_BY_KEY, categoryHref, categoryNavId, isCategoryKey, parseCategoryPath, type AnyCategoryKey } from '@/lib/categories';
import type { MenuItem } from '@/types';
import { withBrainMenu } from '@/lib/screen-modules/brain';
import { useSession } from './use-session';
import { useUIStore } from '@/stores/ui-store';

export interface ResolvedMenuNav extends ResolvedNav {
  activeCategory?: AnyCategoryKey;
}

function resolveCategoryRoute(items: MenuItem[], pathname: string): ResolvedMenuNav | null {
  const parsed = parseCategoryPath(pathname);
  if (!parsed) return null;
  const byOrder = (a: MenuItem, b: MenuItem) => a.order - b.order;
  const active2 = items.find((i) => i.id === parsed.l2Id && i.level === 2);
  if (!active2) return null;
  const active1 = active2.parentId ? items.find((i) => i.id === active2.parentId) : undefined;
  const l1 = items.filter((i) => i.level === 1 && !i.masterOnly).sort(byOrder);
  const l2 = active1 ? items.filter((i) => i.parentId === active1.id && !i.masterOnly).sort(byOrder) : [];
  const l3 = items.filter((i) => i.parentId === active2.id && !i.masterOnly).sort(byOrder);
  const activeCategory: AnyCategoryKey = isCategoryKey(parsed.categoryKey) ? parsed.categoryKey : 'operations';
  const catDef = CATEGORY_BY_KEY[activeCategory];
  const catItem: MenuItem = {
    id: categoryNavId(active2.id, activeCategory),
    parentId: active2.id,
    level: 3,
    label: catDef.label,
    href: categoryHref(active2.id, activeCategory),
    order: 0,
  };
  return {
    l1,
    l2,
    l3,
    active1,
    active2,
    activeCategory,
    trail: [active1, active2, catItem].filter(Boolean) as MenuItem[],
  };
}

/** Menu for the signed-in user: from the Laravel API when live, otherwise the built-in config filtered by role. */
export function useMenu() {
  const pathname = usePathname();
  const { data, isLoading } = useSession();
  const rememberRoute = useUIStore((s) => s.rememberRoute);
  const live = !!data?.live;
  const split = useMemo(() => (live ? splitMenus(withBrainMenu(data?.menus ?? [], data?.user.roleLabel)) : null), [data?.menus, data?.user.roleLabel, live]);
  const items = useMemo(() => (!data ? [] : split ? split.all : visibleMenu(menuConfig, data.permissions)), [data, split]);
  const nav = useMemo<ResolvedMenuNav>(() => {
    const catNav = resolveCategoryRoute(items, pathname);
    if (catNav) return catNav;
    const base = live ? resolveLiveNav(items, pathname) : resolveNav(items, pathname);
    return base.active3 ? { ...base, activeCategory: 'operations' } : base;
  }, [items, pathname, live]);
  useEffect(() => { const m = nav.active1?.id; if (m && (nav.active3 || nav.activeCategory)) rememberRoute(m, pathname); }, [pathname, nav.active1?.id, nav.active3, nav.activeCategory, rememberRoute]);
  /** Live only: modules for the main row, and the master setup menu shown separately (like the old ERP). */
  return { items, nav, isLoading, pathname, main: split?.main, masters: split?.masters };
}
