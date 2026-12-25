'use client';
import * as React from 'react';
import { useQuery } from '@tanstack/react-query';
import { BrainCircuit, Info } from 'lucide-react';
import { Badge, type BadgeProps } from '@/components/ui/badge';
import { Card } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { EmptyState, ErrorState } from '@/components/ui/states';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { THEAD, th } from '@/features/inventory/common';
import { useLive } from '@/hooks/use-live';
import { fetchPedagogyEngine, type PedagogyRule, type PedagogySection } from '@/services/lms-pedagogy';

/** LMS + PAL > PAL > Pedagogy Engine: the reference rules for choosing how a topic is taught. Read only. */

const BAND_TONE: Record<string, BadgeProps['variant']> = { critical: 'danger', warning: 'warning', neutral: 'neutral', good: 'success', flow: 'info' };

/** "concept_based or flashcard" -> "Concept based or flashcard" */
const words = (v: string) => { const s = v.replace(/_/g, ' '); return s.charAt(0).toUpperCase() + s.slice(1); };

function Part({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className="text-support font-medium text-subtle">{label}</dt>
      <dd className="mt-0.5 break-words text-sm">{children}</dd>
    </div>
  );
}

function RuleCard({ rule }: { rule: PedagogyRule }) {
  return (
    <li>
      <Card className="space-y-3 p-4">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="min-w-0">
            {rule.group && <p className="text-support font-medium text-primary">{rule.group}</p>}
            <p className="break-words font-mono text-sm font-semibold">IF {rule.condition}</p>
          </div>
          {rule.pedagogy && <Badge>{words(rule.pedagogy)}</Badge>}
        </div>
        <dl className="grid gap-3 md:grid-cols-2">
          {rule.action && <Part label="What to serve">{rule.action}</Part>}
          {rule.h5p_type && <Part label="Activity type">{rule.h5p_type}</Part>}
          {rule.h5p_priority.length > 0 && <Part label="Activity types, in order of preference">{rule.h5p_priority.join(' → ')}</Part>}
          {rule.scaffolding && <Part label="Support given">{rule.scaffolding}</Part>}
          {rule.trigger && <Part label="Then">{rule.trigger}</Part>}
          {rule.reason && <Part label="Why">{rule.reason}</Part>}
          {rule.do_not.length > 0 && <Part label="Do not">{rule.do_not.join('; ')}</Part>}
          {rule.avoid.length > 0 && <Part label="Avoid">{rule.avoid.join('; ')}</Part>}
        </dl>
      </Card>
    </li>
  );
}

function Signals({ section }: { section: PedagogySection }) {
  return (
    <div className="space-y-4">
      <Card className="overflow-x-auto">
        <table className="w-full text-left text-sm">
        <thead className={THEAD}><tr><th className={th}>Signal</th><th className={th}>What it measures</th><th className={th}>Weight</th></tr></thead>
        <tbody>
          {section.signals.map((s) => (
            <tr key={s.id} className="border-t border-border align-top">
              <td className="px-4 py-3 font-medium">{s.name}</td>
              <td className="px-4 py-3 text-subtle">{s.description}</td>
              <td className="px-4 py-3 tabular-nums">{s.weight_percent === null ? '' : `${s.weight_percent}%`}</td>
            </tr>
          ))}
        </tbody>
        </table>
      </Card>
      <Card className="overflow-x-auto">
        <table className="w-full text-left text-sm">
        <thead className={THEAD}><tr><th className={th}>Score</th><th className={th}>Reading</th><th className={th}>What to do</th></tr></thead>
        <tbody>
          {section.bands.map((b) => (
            <tr key={b.id} className="border-t border-border align-top">
              <td className="px-4 py-3 font-medium tabular-nums">{b.range}</td>
              <td className="px-4 py-3"><Badge variant={BAND_TONE[b.tone] ?? 'neutral'}>{b.label}</Badge></td>
              <td className="px-4 py-3 text-subtle">{b.action}</td>
            </tr>
          ))}
        </tbody>
        </table>
      </Card>
    </div>
  );
}

function Triggers({ section }: { section: PedagogySection }) {
  return (
    <Card className="overflow-x-auto">
      <table className="w-full text-left text-sm">
      <thead className={THEAD}><tr><th className={th}>When</th><th className={th}>Teaching method</th><th className={th}>Activity type</th><th className={th}>Duration</th></tr></thead>
      <tbody>
        {section.triggers.map((t) => (
          <tr key={t.id} className="border-t border-border align-top">
            <td className="px-4 py-3">
              <p className="font-medium">{t.trigger}</p>
              {t.outcome && <p className="mt-0.5 text-support text-subtle">{t.outcome}</p>}
              {t.source_tier && <p className="mt-0.5 text-support text-subtle">From {words(t.source_tier)}</p>}
            </td>
            <td className="px-4 py-3">{t.pedagogy ? words(t.pedagogy) : '—'}</td>
            <td className="px-4 py-3 text-subtle">{t.h5p_type || '—'}</td>
            <td className="px-4 py-3 text-subtle">{t.duration ? words(t.duration) : '—'}</td>
          </tr>
        ))}
      </tbody>
      </table>
    </Card>
  );
}

export function PedagogyEngineScreen() {
  const { ready } = useLive();
  const q = useQuery({ queryKey: ['live', 'lms-pedagogy'], queryFn: fetchPedagogyEngine, enabled: ready });
  const sections = q.data?.sections ?? [];

  if (!ready || q.isLoading) return <div className="space-y-3"><Skeleton className="h-20" /><Skeleton className="h-40" /></div>;
  if (q.error) return <Card><ErrorState description={(q.error as Error).message} onRetry={() => q.refetch()} /></Card>;
  if (!sections.length) return <Card><EmptyState icon={<BrainCircuit aria-hidden />} title="No teaching rules" description="No rule set is installed on this server." /></Card>;

  return (
    <div className="space-y-4">
      <p className="flex items-start gap-2 text-sm text-subtle">
        <Info aria-hidden className="mt-0.5 h-4 w-4 shrink-0" />
        <span>Reference rules ({q.data?.version}) for choosing how to teach a topic. They are a guide for teachers: nothing here is applied to students automatically.</span>
      </p>
      <Tabs defaultValue={sections[0].key}>
        <TabsList className="flex-wrap">
          {sections.map((s) => <TabsTrigger key={s.key} value={s.key}>{s.name.split(':')[0]}</TabsTrigger>)}
        </TabsList>
        {sections.map((s) => (
          <TabsContent key={s.key} value={s.key} className="space-y-4">
            <div>
              <h2 className="text-lg font-semibold">{s.name}</h2>
              {s.subtitle && <p className="mt-1 text-sm text-subtle">{s.subtitle}</p>}
              {s.summary && <p className="mt-2 text-sm">{s.summary}</p>}
            </div>
            {s.type === 'signals' ? <Signals section={s} />
              : s.type === 'triggers' ? <Triggers section={s} />
                : <ul className="space-y-3">{s.rules.map((r) => <RuleCard key={r.id} rule={r} />)}</ul>}
          </TabsContent>
        ))}
      </Tabs>
    </div>
  );
}
