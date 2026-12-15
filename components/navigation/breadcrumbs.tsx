'use client';
import Link from 'next/link';
import { ChevronRight, Home } from 'lucide-react';
import { useMenu } from '@/hooks/use-menu';

export function Breadcrumbs() {
  const { nav } = useMenu();
  return (
    <nav aria-label="Breadcrumb" className="min-w-0">
      <ol className="flex min-w-0 items-center gap-1 text-support text-subtle">
        <li><Link href="/overview/dashboard/executive" aria-label="Home" className="flex items-center rounded-control p-1 hover:bg-primary-soft hover:text-primary"><Home className="size-3.5" /></Link></li>
        {nav.trail.map((t, i) => (
          <li key={t.id} className="flex min-w-0 items-center gap-1">
            <ChevronRight className="size-3 shrink-0" aria-hidden />
            {i === nav.trail.length - 1 ? <span aria-current="page" className="truncate font-medium text-foreground">{t.label}</span> : <Link href={t.href} className="truncate hover:text-primary">{t.label}</Link>}
          </li>
        ))}
      </ol>
    </nav>
  );
}
