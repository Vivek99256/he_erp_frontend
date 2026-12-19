'use client';
import * as React from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { ChevronRight, Home } from 'lucide-react';
import { useMenu } from '@/hooks/use-menu';
import { categoryHref, findModuleReports } from '@/lib/categories';

function ActiveTabCrumb() {
  const { nav, items } = useMenu();
  const searchParams = useSearchParams();
  const tabList = React.useMemo(() => {
    if (nav.activeCategory === 'operations') return nav.l3;
    if (nav.activeCategory === 'reports' && nav.active2) return findModuleReports(items, nav.active2);
    return [];
  }, [nav.activeCategory, nav.l3, nav.active2, items]);

  if (tabList.length === 0) return null;
  const tabId = searchParams?.get('tab');
  const activeOp = (tabId ? tabList.find((i) => i.id === tabId) : undefined) ?? tabList[0];
  if (!activeOp) return null;
  return (
    <li className="flex min-w-0 items-center gap-1">
      <ChevronRight className="size-3 shrink-0" aria-hidden />
      <span aria-current="page" className="truncate font-medium text-foreground">{activeOp.label}</span>
    </li>
  );
}

export function Breadcrumbs() {
  const { nav, items } = useMenu();
  const hasTabList =
    nav.activeCategory === 'operations'
      ? nav.l3.length > 0
      : nav.activeCategory === 'reports' && nav.active2
        ? findModuleReports(items, nav.active2).length > 0
        : false;
  const showTabCrumb = !nav.active3 && hasTabList;
  return (
    <nav aria-label="Breadcrumb" className="min-w-0">
      <ol className="flex min-w-0 items-center gap-1 text-support text-subtle">
        <li><Link href="/overview/dashboard/executive" aria-label="Home" className="flex items-center rounded-control p-1 hover:bg-primary-soft hover:text-primary"><Home className="size-3.5" /></Link></li>
        {nav.trail.map((t, i) => {
          const isLast = i === nav.trail.length - 1 && !showTabCrumb;
          const href = t.level === 2 && nav.l3.length > 0 ? categoryHref(t.id, 'operations') : t.href;
          return (
            <li key={t.id} className="flex min-w-0 items-center gap-1">
              <ChevronRight className="size-3 shrink-0" aria-hidden />
              {isLast ? <span aria-current="page" className="truncate font-medium text-foreground">{t.label}</span> : <Link href={href} className="truncate hover:text-primary">{t.label}</Link>}
            </li>
          );
        })}
        {showTabCrumb && (
          <React.Suspense fallback={null}>
            <ActiveTabCrumb />
          </React.Suspense>
        )}
      </ol>
    </nav>
  );
}
