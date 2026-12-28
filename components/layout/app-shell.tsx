'use client';
import * as React from 'react';
import { usePathname } from 'next/navigation';
import { Printer, Rows3, Rows4, Zap, ZapOff } from 'lucide-react';
import { AppHeader } from './app-header';
import { ThreeLevelNav } from '@/components/navigation/three-level-nav';
import { ModuleToolStrip } from '@/components/navigation/module-tool-strip';
import { Breadcrumbs } from '@/components/navigation/breadcrumbs';
import { CommandPalette } from '@/components/navigation/command-palette';
import { Button } from '@/components/ui/button';
import { GroupBanner } from './group-banner';
import { SessionSync } from './session-sync';
import { AssistantScreen } from '@/components/assistant/assistant-screen';
import { useSession } from '@/hooks/use-session';
import { Tooltip } from '@/components/ui/tooltip';
import { useUIStore } from '@/stores/ui-store';

/** Full-width, sidebar-free shell: header -> 3 nav rows -> breadcrumb/toolbar -> workspace -> footer. */
export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const onDashboard = pathname.startsWith('/overview/dashboard');
  const { density, setDensity, reduceMotion, setReduceMotion } = useUIStore();
  const live = !!useSession().data?.live;
  return (
    <div className="flex min-h-screen flex-col" data-density={density}>
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[200] focus:rounded-control focus:bg-primary focus:px-4 focus:py-2 focus:text-primary-foreground">Skip to content</a>
      <div className="z-40 md:sticky md:top-0 shadow-card"><AppHeader /><ThreeLevelNav /><ModuleToolStrip /><GroupBanner /></div>
      {!onDashboard && (
        <div className="no-print border-b border-border/60 bg-background px-4 py-1.5 md:px-6">
          <div className="mx-auto flex max-w-[137.5rem] items-center justify-between gap-3">
            <Breadcrumbs />
            <div className="flex shrink-0 items-center gap-1">
              <Tooltip content={density === 'compact' ? 'Switch to comfortable density' : 'Switch to compact density'}>
                <Button variant="ghost" size="icon-sm" aria-label="Toggle density" aria-pressed={density === 'compact'} onClick={() => setDensity(density === 'compact' ? 'comfortable' : 'compact')}>{density === 'compact' ? <Rows4 /> : <Rows3 />}</Button>
              </Tooltip>
              <Tooltip content={reduceMotion ? 'Turn animations on' : 'Reduce motion'}>
                <Button variant="ghost" size="icon-sm" aria-label="Reduce motion" aria-pressed={reduceMotion} onClick={() => setReduceMotion(!reduceMotion)}>{reduceMotion ? <ZapOff /> : <Zap />}</Button>
              </Tooltip>
              <Tooltip content="Print page"><Button variant="ghost" size="icon-sm" aria-label="Print page" onClick={() => window.print()}><Printer /></Button></Tooltip>
            </div>
          </div>
        </div>
      )}
      <main id="main" className="mx-auto w-full max-w-[137.5rem] flex-1 px-4 pb-10 pt-3.5 md:px-6 2xl:px-10">{children}</main>
      <footer className="no-print border-t border-border bg-surface px-4 py-3 text-support text-subtle md:px-6">
        <div className="mx-auto flex max-w-[137.5rem] flex-wrap items-center justify-between gap-2"><span>&copy; 2026 Scholar Clone College ERP</span><span>{live ? 'Connected to the ERP backend' : 'Frontend preview build - sample data, no backend connected'}</span></div>
      </footer>
      <SessionSync />
      <CommandPalette />
      <AssistantScreen />
    </div>
  );
}
