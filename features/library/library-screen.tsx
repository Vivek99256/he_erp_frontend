'use client';
import * as React from 'react';
import { cn } from '@/lib/utils';
import { CatalogueTab } from './catalogue-tab';
import { CirculationTab } from './circulation-tab';
import { ReportsTab } from './reports-tab';

const TABS = [['catalogue', 'Catalogue'], ['circulation', 'Issue and return'], ['reports', 'Reports']] as const;

/** Library: the old ERP's single "Book Resources" page, split into catalogue, circulation and reports. */
export function LibraryScreen() {
  const [tab, setTab] = React.useState<(typeof TABS)[number][0]>('catalogue');
  return (
    <div className="space-y-4">
      <div role="tablist" aria-label="Library" className="inline-flex rounded-control border border-border bg-surface p-1">
        {TABS.map(([k, label]) => (
          <button key={k} role="tab" aria-selected={tab === k} type="button" onClick={() => setTab(k)}
            className={cn('rounded-control px-4 py-1.5 text-sm font-medium transition-colors', tab === k ? 'bg-primary-soft text-primary' : 'text-text-secondary hover:text-foreground')}>{label}</button>
        ))}
      </div>
      {tab === 'catalogue' && <CatalogueTab />}
      {tab === 'circulation' && <CirculationTab />}
      {tab === 'reports' && <ReportsTab />}
    </div>
  );
}
