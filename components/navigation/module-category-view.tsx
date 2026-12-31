'use client';
import * as React from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { ChevronDown, ChevronRight, Layers, ShieldAlert } from 'lucide-react';
import { useMenu } from '@/hooks/use-menu';
import { useSession } from '@/hooks/use-session';
import { useUIStore } from '@/stores/ui-store';
import { screens } from '@/features/registry';
import { ScreenView } from '@/features/engine/screen';
import { CATEGORY_BY_KEY, MODULE_CATEGORIES, categoryHref, findModuleReports, isCategoryKey, isToolCategoryKey } from '@/lib/categories';
import { liveScreens, rightGroupIcon } from '@/lib/live-menu';
import type { MenuItem } from '@/types';
import { cn } from '@/lib/utils';
import { iconFor } from './icon-map';
import { ScrollableTabStrip } from './scrollable-tab-strip';
import { OperationScreen } from './operation-screen';
import { ModuleGraphTab } from './module-graph-tab';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { EmptyState } from '@/components/ui/states';

/**
 * Category & tool page view (/modules/<l2Id>/<categoryKey>?tab=<opId>).
 * Supports both Level 3 categories (Operations, Reports, Intelligence, Communication, AI Stack, Schedular)
 * and the header tool-strip modules (Onboarding, Process Builder, Master Setup, Help Guide/Support,
 * Workflow, Audit Trail, Knowledge Graph, Recommendation).
 */
export function ModuleCategoryView({
  l2Id,
  categoryKey,
}: {
  l2Id: string;
  categoryKey: string;
}) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { data: session, isLoading: sessionLoading } = useSession();
  const { items, isLoading: menuLoading } = useMenu();
  const openMenuBranch = useUIStore((s) => s.openMenuBranch);

  const normalizedKey = categoryKey.toLowerCase();
  const catDef = isCategoryKey(normalizedKey) ? CATEGORY_BY_KEY[normalizedKey] : undefined;

  const loading = (sessionLoading || menuLoading) && items.length === 0;
  const l2 = React.useMemo(() => items.find((i) => i.id === l2Id && i.level === 2), [items, l2Id]);
  const l1 = React.useMemo(() => (l2?.parentId ? items.find((i) => i.id === l2.parentId) : undefined), [items, l2]);
  const ops = React.useMemo(
    () => (l2 ? items.filter((i) => i.parentId === l2.id && !i.masterOnly).sort((a, b) => a.order - b.order) : []),
    [items, l2],
  );
  const reportOps = React.useMemo(
    () => (l2 ? findModuleReports(items, l2) : []),
    [items, l2],
  );
  const masterOps = React.useMemo<MenuItem[]>(() => {
    if (!l2 || !session?.rightMenus?.[l2.id]) return [];
    const seen = new Set<string>();
    const out: MenuItem[] = [];
    for (const group of session.rightMenus[l2.id]) {
      for (const child of group.children) {
        const id = String(child.id);
        if (seen.has(id)) continue;
        seen.add(id);
        out.push({
          id,
          parentId: l2.id,
          level: 3,
          label: child.name,
          href: `${categoryHref(l2.id, 'master-setup')}?tab=${id}`,
          order: out.length,
          legacy: child.link ?? undefined,
          opId: child.link ? liveScreens[child.link] : undefined,
        });
      }
    }
    return out;
  }, [l2, session]);

  const isOperations = catDef?.key === 'operations';
  const isReports = catDef?.key === 'reports';
  const isMasterSetup = catDef?.key === 'master-setup';
  const tabItems = isOperations ? ops : isReports ? reportOps : isMasterSetup ? masterOps : [];

  const requestedTab = searchParams?.get('tab') ?? null;
  const activeOp = React.useMemo(() => {
    if (tabItems.length === 0) return undefined;
    if (requestedTab) {
      const match = tabItems.find((o) => o.id === requestedTab);
      if (match) return match;
    }
    return tabItems[0];
  }, [tabItems, requestedTab]);

  const selectTab = React.useCallback(
    (tabId: string) => {
      const params = new URLSearchParams(searchParams?.toString() ?? '');
      params.set('tab', tabId);
      router.replace(`?${params.toString()}`, { scroll: false });
    },
    [router, searchParams],
  );

  if (loading || !session) {
    return (
      <div className="space-y-3">
        <Skeleton className="h-24 w-full rounded-card" />
        <Skeleton className="h-64 w-full rounded-card" />
      </div>
    );
  }

  if (!l2 || !catDef) {
    return (
      <EmptyState
        icon={<ShieldAlert className="size-11" strokeWidth={1.5} />}
        title="You do not have access to this page"
        description="This menu is not available for your account. Contact an administrator if you need access."
        action={
          <Button asChild>
            <Link href="/overview/dashboard/executive">Back to dashboard</Link>
          </Button>
        }
      />
    );
  }

  const isTool = isToolCategoryKey(catDef.key);
  const isTabbedCategory = isOperations || isReports || isMasterSetup;
  const CatIcon = iconFor(catDef.icon);
  // the built-in tool screens (workflow, audit trail, AI ...) are design samples: never shown on the real backend
  const builtSpec = !session.live && catDef.screenId ? screens[catDef.screenId] : undefined;
  const masterGroups = session.rightMenus?.[l2.id] ?? [];
  const countUnit = isReports
    ? (tabItems.length === 1 ? 'report' : 'reports')
    : isMasterSetup
      ? (tabItems.length === 1 ? 'master' : 'masters')
      : (tabItems.length === 1 ? 'screen' : 'screens');

  return (
    <div className="space-y-3.5">
      <Card className="overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2">
          <div className="no-scrollbar flex min-w-0 flex-1 items-center gap-2 overflow-x-auto">
            <button
              type="button"
              onClick={() => openMenuBranch(l1?.id ?? null, l2.id)}
              title="Switch module or submenu"
              className="inline-flex h-7 shrink-0 items-center gap-1.5 rounded-control border border-border bg-background px-2.5 text-[0.8125rem] font-bold text-navy transition-colors duration-nav hover:border-sky hover:text-primary"
            >
              <span className="max-w-[11.25rem] truncate">{l2.label}</span>
              <ChevronDown className="size-3.5 text-text-secondary" aria-hidden />
            </button>

            <span className="h-4 w-px shrink-0 bg-border" aria-hidden />

            <nav aria-label={`${l2.label} categories`} className="flex items-center gap-1">
              {MODULE_CATEGORIES.map((cat) => {
                const Icon = iconFor(cat.icon);
                const active = cat.key === catDef.key;
                return (
                  <Link
                    key={cat.key}
                    href={categoryHref(l2.id, cat.key)}
                    aria-current={active ? 'page' : undefined}
                    className={cn(
                      'inline-flex h-7 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-control px-2.5 text-[0.7812rem] font-semibold transition-colors duration-nav',
                      active
                        ? 'bg-primary-soft text-primary'
                        : 'text-text-secondary hover:bg-background hover:text-navy',
                    )}
                  >
                    <Icon className="size-3.5" aria-hidden />
                    <span>{cat.label}</span>
                  </Link>
                );
              })}
            </nav>
          </div>

          {isTabbedCategory && tabItems.length > 0 ? (
            <Badge variant="neutral" className="shrink-0 tabular">
              {tabItems.length} {countUnit}
            </Badge>
          ) : isTool ? (
            <Badge variant="info" className="shrink-0">
              {catDef.label}
            </Badge>
          ) : null}
        </div>

        {isTabbedCategory && tabItems.length > 0 && activeOp && (
          <div className="border-t border-border">
            <ScrollableTabStrip
              embedded
              items={tabItems.map((o) => ({ id: o.id, label: o.label }))}
              activeId={activeOp.id}
              onSelect={selectTab}
            />
          </div>
        )}
      </Card>

      {isTabbedCategory ? (
        tabItems.length > 0 && activeOp ? (
          <OperationScreen
            compact
            item={activeOp}
            moduleLabel={l1?.label ?? ''}
            trailLabels={[l1?.label, l2.label, ...(isReports ? ['Reports'] : isMasterSetup ? ['Master Setup'] : []), activeOp.label].filter(Boolean) as string[]}
            live={!!session.live}
          />
        ) : (
          <Card className="px-5 py-12 text-center">
            <Layers className="mx-auto mb-2 size-8 text-text-muted" aria-hidden />
            <p className="text-sm font-semibold text-navy">
              {isReports ? `Nothing in Reports yet` : `No operations available`}
            </p>
            <p className="mt-1 text-sm text-text-secondary">
              {isReports
                ? `There are no reports configured for ${l2.label} yet.`
                : `There are no ${l2.label} screens available for your account.`}
            </p>
            {isReports && ops.length > 0 && (
              <div className="mt-4">
                <Button variant="outline" size="sm" asChild>
                  <Link href={categoryHref(l2.id, 'operations')}>Open Operations</Link>
                </Button>
              </div>
            )}
          </Card>
        )
      ) : catDef.key === 'master-setup' ? (
        masterGroups.length > 0 ? (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
            {masterGroups.map((group) => {
              const GroupIcon = iconFor(rightGroupIcon(group));
              return (
                <Card key={group.id} className="p-4">
                  <div className="mb-3 flex items-center gap-2.5 border-b border-border pb-2.5">
                    <span className="flex size-8 shrink-0 items-center justify-center rounded-control bg-primary-soft text-primary">
                      <GroupIcon className="size-4" aria-hidden />
                    </span>
                    <div className="min-w-0 flex-1">
                      <h2 className="truncate text-card-title text-navy">{group.name}</h2>
                    </div>
                    <Badge variant="neutral" className="tabular">{group.children.length}</Badge>
                  </div>
                  <ul className="space-y-1">
                    {group.children.map((child, idx) => (
                      <li key={`${child.id}-${idx}`}>
                        <Link
                          href={`/m/${child.id}`}
                          className="flex items-center justify-between gap-2 rounded-control px-2.5 py-1.5 text-sm font-medium text-foreground transition-colors hover:bg-primary-soft/60 hover:text-primary"
                        >
                          <span className="truncate">{child.name}</span>
                          <ChevronRight className="size-3.5 shrink-0 text-text-muted" aria-hidden />
                        </Link>
                      </li>
                    ))}
                  </ul>
                </Card>
              );
            })}
          </div>
        ) : (
          <Card className="px-5 py-12 text-center">
            <span className="mx-auto mb-3 flex size-11 items-center justify-center rounded-full bg-primary-soft text-primary">
              <CatIcon className="size-5" aria-hidden />
            </span>
            <p className="text-sm font-semibold text-navy">No Master Setup menus for {l2.label}</p>
            <p className="mx-auto mt-1 max-w-md text-sm text-text-secondary">
              No master setup pages are assigned to {l2.label} for your account.
            </p>
          </Card>
        )
      ) : catDef.key === 'knowledge-graph' && session?.live ? (
        // Real, live-data tab — bypasses the mock-screen registry below (reserved for
        // demo-mode sample content, see builtSpec's own comment) since this module
        // genuinely has a backend behind it now. Every other category key's behavior,
        // including the "not available yet" placeholder further down, is untouched.
        <ModuleGraphTab l2Id={l2.id} />
      ) : builtSpec && catDef.screenId ? (
        <ScreenView
          compact
          spec={builtSpec}
          id={catDef.screenId}
          label={`${l2.label} · ${catDef.label}`}
          moduleLabel={l2.label}
        />
      ) : (
        <Card className="px-5 py-12 text-center">
          <span className="mx-auto mb-3 flex size-11 items-center justify-center rounded-full bg-primary-soft text-primary">
            <CatIcon className="size-5" aria-hidden />
          </span>
          <p className="text-sm font-semibold text-navy">{session.live && catDef.screenId ? `${catDef.label} is not available yet` : `Nothing in ${catDef.label} yet`}</p>
          <p className="mx-auto mt-1 max-w-md text-sm text-text-secondary">
            {session.live && catDef.screenId ? 'This tool is not connected to the ERP yet.' : `There are no ${catDef.label.toLowerCase()} pages configured for ${l2.label} yet.`}
          </p>
          {ops.length > 0 && (
            <div className="mt-4">
              <Button variant="outline" size="sm" asChild>
                <Link href={categoryHref(l2.id, 'operations')}>Open Operations</Link>
              </Button>
            </div>
          )}
        </Card>
      )}
    </div>
  );
}
