'use client';
import { useEffect, useMemo } from 'react';
import { usePathname } from 'next/navigation';
import { menuConfig } from '@/config/navigation';
import { resolveNav, visibleMenu } from '@/lib/navigation';
import { useSession } from './use-session';
import { useUIStore } from '@/stores/ui-store';

export function useMenu() {
  const pathname = usePathname();
  const { data, isLoading } = useSession();
  const rememberRoute = useUIStore((s) => s.rememberRoute);
  const items = useMemo(() => (data ? visibleMenu(menuConfig, data.permissions) : []), [data]);
  const nav = useMemo(() => resolveNav(items, pathname), [items, pathname]);
  useEffect(() => { const [m] = pathname.split('/').filter(Boolean); if (m && nav.active3) rememberRoute(m, pathname); }, [pathname, nav.active3, rememberRoute]);
  return { items, nav, isLoading, pathname };
}
