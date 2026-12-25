'use client';
import { ChevronRight, Hammer, Layers } from 'lucide-react';
import { screens } from '@/features/registry';
import { ScreenView } from '@/features/engine/screen';
import { genericScreen } from '@/features/engine/generic';
import { PageHeader } from '@/components/layout/page-header';
import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Card } from '@/components/ui/card';
import { CustomModuleGate } from '@/features/account/custom-module-page';
import type { MenuItem } from '@/types';

/**
 * Renders an operation screen for either live API menus or demo config menus.
 * Shared by standalone routes (/m/<id>, /<mod>/<sub>/<op>) and embedded category tabs.
 */
export function OperationScreen({
  item,
  moduleLabel,
  trailLabels,
  live,
  compact = false,
}: {
  item: MenuItem;
  moduleLabel: string;
  trailLabels: string[];
  live: boolean;
  compact?: boolean;
}) {
  if (!live) {
    const spec = screens[item.id] ?? genericScreen(item.label);
    return <ScreenView spec={spec} id={item.id} label={item.label} moduleLabel={moduleLabel} item={item} compact={compact} />;
  }

  const spec = item.opId ? screens[item.opId] : undefined;
  if (spec && item.opId) {
    return <ScreenView spec={spec} id={item.opId} label={item.label} moduleLabel={moduleLabel} item={item} compact={compact} />;
  }

  // a page made in Custom module has no built screen of its own: the generic page of its table takes its place
  if (!compact && item.legacy) return <CustomModuleGate link={item.legacy} fallback={<NotBuilt item={item} trailLabels={trailLabels} compact={false} />} />;
  return <NotBuilt item={item} trailLabels={trailLabels} compact={compact} />;
}

function NotBuilt({ item, trailLabels, compact }: { item: MenuItem; trailLabels: string[]; compact: boolean }) {
  const path = trailLabels.join(' / ');

  if (compact) {
    return (
      <Card className="overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-5 py-4">
          <div className="flex min-w-0 items-center gap-3">
            <span className="flex size-10 shrink-0 items-center justify-center rounded-control bg-primary-soft text-primary">
              <Layers className="size-5" aria-hidden />
            </span>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="truncate text-section text-navy">{item.label}</h2>
                <Badge variant="info">Coming soon</Badge>
              </div>
              <p className="mt-0.5 flex flex-wrap items-center gap-1 text-support text-text-secondary">
                {trailLabels.map((segment, idx) => (
                  <span key={`${segment}-${idx}`} className="inline-flex items-center gap-1">
                    {idx > 0 && <ChevronRight className="size-3 text-text-muted" aria-hidden />}
                    <span>{segment}</span>
                  </span>
                ))}
              </p>
            </div>
          </div>
          {item.legacy && (
            <div className="flex items-center gap-2 rounded-control border border-border bg-background px-3 py-1.5 text-support">
              <span className="text-text-secondary">ERP route</span>
              <code className="font-mono font-semibold text-navy">{item.legacy}</code>
            </div>
          )}
        </div>
        <div className="px-5 py-6">
          <div className="flex items-start gap-3 rounded-control border border-border bg-background/60 p-4">
            <Hammer className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden />
            <div>
              <p className="text-sm font-semibold text-navy">Not built in the new frontend yet</p>
              <p className="mt-0.5 text-sm text-text-secondary">
                This menu is active for your account and mapped in the ERP tree. Its upgraded workspace screen will appear here once ported.
              </p>
            </div>
          </div>
        </div>
      </Card>
    );
  }

  return (
    <>
      <PageHeader title={item.label} description={path} />
      <Alert variant="info" title="Not built in the new frontend yet" className="mb-4">
        This page exists in the ERP menu and your account has access to it. Its new screen has not been built yet.
      </Alert>
      <Card className="p-5">
        <div className="mb-3 flex items-center gap-2 text-card-title text-navy">
          <Hammer className="size-4 text-primary" aria-hidden />
          Menu details
        </div>
        <dl className="grid grid-cols-1 gap-x-6 gap-y-3 sm:grid-cols-2">
          <div>
            <dt className="text-support text-text-secondary">Menu path</dt>
            <dd className="text-sm font-medium">{path}</dd>
          </div>
          <div>
            <dt className="text-support text-text-secondary">Existing ERP route</dt>
            <dd className="tabular text-sm font-medium">{item.legacy || '—'}</dd>
          </div>
        </dl>
      </Card>
    </>
  );
}
