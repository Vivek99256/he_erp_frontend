'use client';
import Link from 'next/link';
import { ShieldAlert } from 'lucide-react';
import { useMenu } from '@/hooks/use-menu';
import { useSession } from '@/hooks/use-session';
import { liveScreens } from '@/lib/live-menu';
import { OperationScreen } from '@/components/navigation/operation-screen';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { EmptyState } from '@/components/ui/states';
import type { MenuItem } from '@/types';

/** A page from the API menu (/m/<id>). Shows the matching built screen, or an honest "not built yet" page. */
export function LiveMenuPage({ id }: { id: string }) {
  const { data: session, isLoading } = useSession(); const { items, nav } = useMenu();
  if (isLoading || !session) return <div className="space-y-3"><Skeleton className="h-9 w-64" /><Skeleton className="h-64 w-full" /></div>;

  let item: MenuItem | undefined = session.live ? items.find((i) => i.id === id) : undefined;
  if (!item && session.live && session.rightMenus) {
    for (const groups of Object.values(session.rightMenus)) {
      for (const g of groups) {
        const child = g.children.find((c) => String(c.id) === id);
        if (child) {
          item = {
            id: String(child.id),
            parentId: null,
            level: 3,
            label: child.name,
            href: `/m/${child.id}`,
            order: 0,
            legacy: child.link ?? undefined,
            opId: child.link ? liveScreens[child.link] : undefined,
            masterOnly: true,
          };
          break;
        }
      }
      if (item) break;
    }
  }

  if (!item) return <EmptyState icon={<ShieldAlert className="size-11" strokeWidth={1.5} />} title="You do not have access to this page" description="This page is not in your menu. Contact an administrator if you need access." action={<Button asChild><Link href="/overview/dashboard/executive">Back to dashboard</Link></Button>} />;

  return <OperationScreen item={item} moduleLabel={nav.active1?.label ?? ''} trailLabels={nav.trail.length > 0 ? nav.trail.map((t) => t.label) : [item.label]} live />;
}
