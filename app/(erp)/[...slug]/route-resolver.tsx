'use client';
import { ShieldAlert } from 'lucide-react';
import Link from 'next/link';
import { useMenu } from '@/hooks/use-menu';
import { menuConfig } from '@/config/navigation';
import { screens } from '@/features/registry';
import { ScreenView } from '@/features/engine/screen';
import { genericScreen } from '@/features/engine/generic';
import { Skeleton } from '@/components/ui/skeleton';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/states';

/** Client-side permission guard (UX only; Laravel authorises the underlying API calls). */
export function RouteResolver({ id }: { id: string }) {
  const { items, isLoading } = useMenu();
  if (isLoading && items.length === 0) return <div className="space-y-3"><Skeleton className="h-9 w-64" /><Skeleton className="h-64 w-full" /></div>;
  // With the API menu, the dashboards are the home screens: they are not menu entries, so they come from the built-in config.
  const visible = items.find((i) => i.id === id) ?? (id.startsWith('overview.dashboard.') ? menuConfig.find((i) => i.id === id) : undefined);
  if (!visible) return <EmptyState icon={<ShieldAlert className="size-11" strokeWidth={1.5} />} title="You do not have access to this page" description="Your current role does not include this operation. Contact an administrator if you need access." action={<Button asChild><Link href="/overview/dashboard/executive">Back to dashboard</Link></Button>} />;
  const mod = menuConfig.find((i) => i.id === id.split('.')[0]);
  const spec = screens[id] ?? genericScreen(visible.label);
  return <ScreenView spec={spec} id={id} label={visible.label} moduleLabel={mod?.label ?? ''} item={visible} />;
}
