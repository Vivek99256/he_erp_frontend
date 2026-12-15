import { can } from '@/config/permissions';
import type { MenuItem } from '@/types';

export interface ResolvedNav {
  l1: MenuItem[]; l2: MenuItem[]; l3: MenuItem[];
  active1?: MenuItem; active2?: MenuItem; active3?: MenuItem;
  trail: MenuItem[];
}

/** Permission-filter the flat config. A parent is visible only if it has at least one visible child (levels 1-2). */
export function visibleMenu(all: MenuItem[], granted: string[]): MenuItem[] {
  const allowed = all.filter((i) => i.level === 1 || can(granted, i.permission));
  const hasChild = (id: string) => allowed.some((i) => i.parentId === id);
  const l2 = allowed.filter((i) => i.level !== 2 || hasChild(i.id));
  const l1 = l2.filter((i) => i.level !== 1 || l2.some((c) => c.parentId === i.id));
  return l1.map((i) => {
    // Level 1 / 2 hrefs must point to the first *visible* child.
    if (i.level === 3) return i;
    const child = l1.filter((c) => c.parentId === i.id).sort((a, b) => a.order - b.order)[0];
    return child ? { ...i, href: child.href } : i;
  });
}

export function resolveNav(items: MenuItem[], pathname: string): ResolvedNav {
  const byOrder = (a: MenuItem, b: MenuItem) => a.order - b.order;
  const l1 = items.filter((i) => i.level === 1).sort(byOrder);
  const [mod, sub, op] = pathname.split('/').filter(Boolean);
  const active1 = l1.find((i) => i.id === mod) ?? undefined;
  const l2 = active1 ? items.filter((i) => i.parentId === active1.id).sort(byOrder) : [];
  const active2 = active1 && sub ? l2.find((i) => i.id === `${active1.id}.${sub}`) : undefined;
  const l3 = active2 ? items.filter((i) => i.parentId === active2.id).sort(byOrder) : [];
  const active3 = active2 && op ? l3.find((i) => i.id === `${active2.id}.${op}`) : undefined;
  return { l1, l2, l3, active1, active2, active3, trail: [active1, active2, active3].filter(Boolean) as MenuItem[] };
}

export const findByPath = (items: MenuItem[], pathname: string) => {
  const [m, s, o] = pathname.split('/').filter(Boolean);
  return items.find((i) => i.id === [m, s, o].filter(Boolean).join('.'));
};
