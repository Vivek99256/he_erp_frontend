'use client';
import * as React from 'react';
import Link from 'next/link';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { Select } from '@/components/ui/select';
import { EmptyState, ErrorState } from '@/components/ui/states';
import { useLive } from '@/hooks/use-live';
import { useMenu } from '@/hooks/use-menu';
import { cn } from '@/lib/utils';
import { fetchMyTests } from '@/services/competency-tests';
import type { ProfileCompetency } from '@/services/employee-profiles';
import { fetchMyCapability, rateMyself } from '@/services/my-capability';
import { toast } from '@/stores/toast-store';
import { kindLabel } from './competency-dialog';
import { Loading } from './shared';

type Status = 'met' | 'below' | 'unrated' | 'extra';
const statusOf = (c: ProfileCompetency): Status => (c.required === null ? 'extra' : c.level === null ? 'unrated' : c.level >= c.required ? 'met' : 'below');
const CHIP: Record<Status, { label: string; variant: 'success' | 'warning' | 'neutral' }> = {
  met: { label: 'Met', variant: 'success' }, below: { label: 'Below', variant: 'warning' }, unrated: { label: 'Not rated yet', variant: 'neutral' }, extra: { label: 'Not required', variant: 'neutral' },
};
const BAR: Record<Status, string> = { met: 'bg-success', below: 'bg-warning', unrated: 'bg-border', extra: 'bg-text-secondary' };

/** The one requirement to work on next: the largest gap (mandatory first on a tie), otherwise one nobody has rated. */
function nextStep(rows: ProfileCompetency[]) {
  const order = (a: ProfileCompetency, b: ProfileCompetency) => Number(b.mandatory) - Number(a.mandatory) || a.name.localeCompare(b.name);
  const below = rows.filter((c) => statusOf(c) === 'below').sort((a, b) => a.gap! - b.gap! || order(a, b))[0];
  return below ?? rows.filter((c) => statusOf(c) === 'unrated').sort(order)[0] ?? null;
}

/** People & Competency > My Growth > My Capability: the signed-in person's own view. */
export function MyCapabilityScreen() {
  const { ready } = useLive();
  const qc = useQueryClient();
  const { items } = useMenu();
  const record = useQuery({ queryKey: ['live', 'my-capability'], queryFn: fetchMyCapability, enabled: ready });
  const tests = useQuery({ queryKey: ['live', 'my-tests-summary'], queryFn: fetchMyTests, enabled: ready, retry: false });
  const [rating, setRating] = React.useState<number | null>(null);
  const d = record.data;
  if (record.isError) return <Card><ErrorState description={(record.error as Error).message} onRetry={() => record.refetch()} /></Card>;
  if (!d) return <Card><Loading /></Card>;

  const required = d.competencies.filter((c) => c.required !== null);
  const met = required.filter((c) => statusOf(c) === 'met').length;
  const unrated = required.filter((c) => statusOf(c) === 'unrated').length;
  const next = nextStep(d.competencies);
  const belowItems = required.filter((c) => c.mandatory).flatMap((c) => c.items.filter((i) => i.rating !== null && i.rating < c.required!).map((i) => ({ c, i })));
  const open = d.competencies.find((c) => c.id === rating) ?? null;
  const waiting = (tests.data ?? []).filter((t) => t.state !== 'submitted');
  const assessmentPage = items.find((i) => i.legacy === 'competency_my_assessment.index')?.href;

  return (
    <div className="space-y-4">
      {d.jobrole && <p className="text-sm text-text-secondary">Your role: <span className="font-semibold text-navy">{d.jobrole}</span></p>}
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_19rem]">
        <div className="min-w-0 space-y-4">
          {required.length === 0 ? (
            <Card><EmptyState title="No requirements defined yet" description="Your job role does not have competency requirements set up. This is not a gap in your record: there is nothing to compare against yet." /></Card>
          ) : (
            <Card className="space-y-3 p-5">
              <p className="text-support font-medium text-text-secondary">Where I stand against my role</p>
              <p><span className="text-4xl font-semibold tabular text-navy">{met} of {required.length}</span> <span className="text-text-secondary">requirements met</span></p>
              <div className="flex gap-1.5" role="img" aria-label={`${met} met, ${required.length - met - unrated} below, ${unrated} not rated`}>
                {required.map((c) => <div key={c.id} title={`${c.name}: ${CHIP[statusOf(c)].label}`} className={cn('h-2.5 min-w-1 flex-1 rounded-full', BAR[statusOf(c)])} />)}
              </div>
              {unrated > 0 && <p className="text-sm text-text-secondary">{unrated} not rated yet. Not rated is not the same as not met.</p>}
            </Card>
          )}

          {next && (
            <Card className="flex flex-wrap items-center justify-between gap-3 bg-primary-soft p-5">
              <div className="min-w-0">
                <p className="text-support font-semibold text-text-secondary">Your next step</p>
                <p className="font-semibold text-navy">{statusOf(next) === 'below' ? `Close the gap in ${next.name}` : `Rate yourself on ${next.name}`}</p>
                <p className="text-sm text-text-secondary">{statusOf(next) === 'below' ? `You are at level ${next.level}; your role needs level ${next.required}.` : 'Nobody has rated this requirement yet.'}</p>
              </div>
              <Button onClick={() => setRating(next.id)}>Update my self-rating</Button>
            </Card>
          )}

          {d.competencies.length > 0 && (
            <Card className="p-5">
              <h2 className="mb-2 font-semibold text-navy">My requirements</h2>
              <ul className="divide-y divide-border">
                {d.competencies.map((c) => {
                  const s = statusOf(c);
                  return (
                    <li key={c.id} className="grid items-center gap-2 py-3 sm:grid-cols-[minmax(0,2fr)_minmax(0,2fr)_auto_auto]">
                      <p className="text-sm font-medium text-navy">{c.name}{c.mandatory && <Badge variant="neutral" className="ml-2">Required</Badge>}</p>
                      <div>
                        <div className="relative h-2 rounded-full bg-background">
                          <div className={cn('h-2 rounded-full', BAR[s])} style={{ width: `${((c.level ?? 0) / 5) * 100}%` }} />
                          {c.required !== null && <span aria-hidden className="absolute -top-0.5 h-3 w-0.5 -translate-x-1/2 bg-navy" style={{ left: `${(c.required / 5) * 100}%` }} />}
                        </div>
                        <p className="mt-1 text-support text-text-secondary">
                          {c.level === null ? 'No level yet' : `Level ${c.level}`}{c.required !== null && ` · needs ${c.required}`} · {c.coverage}% rated{c.self_only && ' · your rating only'}
                        </p>
                      </div>
                      <Badge variant={CHIP[s].variant}>{CHIP[s].label}</Badge>
                      <Button size="sm" variant="outline" disabled={!c.items.length} onClick={() => setRating(c.id)}>Rate myself</Button>
                    </li>
                  );
                })}
              </ul>
            </Card>
          )}

          {belowItems.length > 0 && (
            <Card className="p-4">
              <p className="text-sm font-semibold text-navy">Specific items below the required level</p>
              <p className="text-support text-text-secondary">These sit inside a required competency, so they matter even where the overall level looks met.</p>
              <ul className="mt-2 space-y-1 text-sm text-navy">
                {belowItems.map(({ c, i }) => <li key={i.id}><span className="font-semibold">{c.name}</span> — {kindLabel(i.kasba_type)} “{i.label}”: <span className="tabular">{i.rating}</span> of {c.required}</li>)}
              </ul>
            </Card>
          )}
        </div>

        <div className="min-w-0 space-y-4">
          {waiting.length > 0 && (
            <Card className="space-y-1 p-5">
              <h2 className="font-semibold text-navy">Coming up</h2>
              {waiting.map((t) => <p key={t.id} className="text-sm text-text-secondary">{t.title} · {t.state === 'in_progress' ? 'in progress' : 'not started'}</p>)}
              {assessmentPage && <Link href={assessmentPage} className="text-sm font-medium text-primary hover:underline">Go to the assessment</Link>}
            </Card>
          )}
          <Card className="space-y-1.5 p-5">
            <h2 className="font-semibold text-navy">What the levels mean</h2>
            <ol className="space-y-1 text-sm text-navy">{d.level_names.map((name, i) => <li key={name}><span className="tabular">{i + 1}</span> · {name}</li>)}</ol>
          </Card>
        </div>
      </div>

      {open && <SelfRating c={open} names={d.level_names} onClose={() => setRating(null)} onSaved={() => qc.invalidateQueries({ queryKey: ['live', 'my-capability'] })} />}
    </div>
  );
}

function SelfRating({ c, names, onClose, onSaved }: { c: ProfileCompetency; names: string[]; onClose: () => void; onSaved: () => void }) {
  const [busy, setBusy] = React.useState<number | null>(null);
  const rate = async (item: number, value: string) => {
    setBusy(item);
    try { toast.success((await rateMyself(item, Number(value))).message); onSaved(); } catch (e) { toast.error((e as Error).message); } finally { setBusy(null); }
  };
  const options = names.map((name, i) => ({ value: String(i + 1), label: `${i + 1} · ${name}` }));

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent size="lg" title={`Rate myself: ${c.name}`} description="Each choice is saved as you make it. Items rated by an assessor or a test cannot be changed here.">
        <ul className="max-h-96 divide-y divide-border overflow-y-auto">
          {c.items.map((i) => {
            const locked = i.rating !== null && i.source !== 'self';
            return (
              <li key={i.id} className="flex flex-wrap items-center justify-between gap-3 py-2">
                <p className="min-w-0 text-sm text-navy">{i.label}<span className="block text-support text-text-secondary">{kindLabel(i.kasba_type)}</span></p>
                {locked ? <Badge variant="neutral">Level {i.rating} · {i.source === 'assessment' ? 'from a test' : 'by an assessor'}</Badge>
                  : <Select aria-label={`My level for ${i.label}`} placeholder="Not rated" disabled={busy === i.id} value={i.rating ? String(i.rating) : undefined} onValueChange={(v) => rate(i.id, v)} options={options} />}
              </li>
            );
          })}
        </ul>
        <div className="flex justify-end pt-3"><Button variant="outline" onClick={onClose}>Done</Button></div>
      </DialogContent>
    </Dialog>
  );
}
