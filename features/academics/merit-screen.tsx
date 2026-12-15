'use client';
import * as React from 'react';
import { Download, Megaphone } from 'lucide-react';
import { PageHeader } from '@/components/layout/page-header';
import { MetricCard } from '@/components/cards/cards';
import { Alert } from '@/components/ui/alert';
import { Avatar } from '@/components/ui/avatar';
import { Badge, StatusBadge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { ConfirmDialog } from '@/components/ui/dialog';
import { Field } from '@/components/ui/field';
import { Select } from '@/components/ui/select';
import { toast } from '@/stores/toast-store';
import { MOCK_NOTICE, personName, rngFor } from '@/lib/mock/gen';
import type { CustomProps } from '@/features/engine/types';
import { CATEGORIES, PROGRAM_LIST, opts } from './data';

interface Applicant { id: string; no: string; name: string; board: number; entrance: number; score: number; category: string; rank: number; catRank: number }

/** Merit list: composite score ranking with seat-matrix driven selected and waitlisted status. */
export function MeritList({ label }: CustomProps) {
  const [program, setProgram] = React.useState<string>(PROGRAM_LIST[0]);
  const [round, setRound] = React.useState('Round 1');
  const [category, setCategory] = React.useState('All');
  const [seats, setSeats] = React.useState('30');
  const [wait, setWait] = React.useState('8');
  const [published, setPublished] = React.useState(false);
  const [confirm, setConfirm] = React.useState(false);
  React.useEffect(() => setPublished(false), [program, round, seats, wait]);

  const all = React.useMemo<Applicant[]>(() => {
    const r = rngFor(`merit|${program}|${round}`);
    const list = Array.from({ length: 48 }, (_, i) => {
      const board = r.int(58, 98); const entrance = r.int(42, 99);
      return { id: `m-${i}`, no: `APP-${26100 + i * 7 + r.int(0, 5)}`, name: personName(r), board, entrance, score: Math.round((board * 0.4 + entrance * 0.6) * 100) / 100, category: r.weighted(CATEGORIES, [5, 3, 1.5, 1, 1.5]), rank: 0, catRank: 0 };
    }).sort((a, b) => b.score - a.score);
    const seen: Record<string, number> = {};
    list.forEach((a, i) => { a.rank = i + 1; seen[a.category] = (seen[a.category] ?? 0) + 1; a.catRank = seen[a.category]; });
    return list;
  }, [program, round]);

  const nSeats = Number(seats); const nWait = Number(wait);
  const statusOf = (a: Applicant) => (a.rank <= nSeats ? 'Selected' : a.rank <= nSeats + nWait ? 'Waitlisted' : 'Rejected');
  const rows = all.filter((a) => category === 'All' || a.category === category);
  const selected = all.filter((a) => a.rank <= nSeats);
  const cutoff = selected[selected.length - 1]?.score ?? 0;

  return (
    <>
      <PageHeader title={label} description="Ranked applicants for a program and round. Change the seat matrix to see who is selected."
        actions={<><Button variant="outline" onClick={() => toast.success('Merit list exported', 'Sample: no file was generated')}><Download />Export PDF</Button><Button disabled={published} onClick={() => setConfirm(true)}><Megaphone />{published ? 'Published' : 'Publish list'}</Button></>} />
      <Card className="mb-4 p-4">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <Field label="Program" className="lg:col-span-2">{(a) => <Select {...a} value={program} onValueChange={setProgram} options={opts(PROGRAM_LIST)} />}</Field>
          <Field label="Admission round">{(a) => <Select {...a} value={round} onValueChange={setRound} options={opts(['Round 1', 'Round 2', 'Round 3', 'Spot round'])} />}</Field>
          <Field label="Seats to fill">{(a) => <Select {...a} value={seats} onValueChange={setSeats} options={opts(['20', '30', '40', '60'])} />}</Field>
          <Field label="Waitlist size">{(a) => <Select {...a} value={wait} onValueChange={setWait} options={opts(['0', '5', '8', '12'])} />}</Field>
        </div>
      </Card>
      <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <MetricCard label="Applicants ranked" value={String(all.length)} />
        <MetricCard label="Selected" value={String(Math.min(nSeats, all.length))} hint={`${nSeats} seats`} />
        <MetricCard label="Waitlisted" value={String(Math.max(0, Math.min(nWait, all.length - nSeats)))} />
        <MetricCard label="Cut-off merit score" value={cutoff.toFixed(2)} hint="Last selected rank" />
      </div>
      {published && <Alert variant="success" title="Merit list published" className="mb-4">Applicants were notified by email and SMS (sample: nothing was sent).</Alert>}
      <Card className="overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-4 py-3">
          <p className="text-sm font-medium">Merit score = 40% Class 12 percentage + 60% entrance score</p>
          <div className="w-44"><Select value={category} onValueChange={setCategory} aria-label="Filter by category" options={opts(['All', ...CATEGORIES])} /></div>
        </div>
        <div className="max-h-[560px] overflow-auto">
          <table className="w-full min-w-[720px] text-sm">
            <caption className="sr-only">Merit list</caption>
            <thead className="sticky top-0 z-10"><tr className="border-b border-border bg-background text-left text-support text-text-secondary">
              <th scope="col" className="px-3 py-2.5 font-semibold">Rank</th><th scope="col" className="px-3 py-2.5 font-semibold">Applicant</th><th scope="col" className="px-3 py-2.5 text-right font-semibold">Class 12 %</th><th scope="col" className="px-3 py-2.5 text-right font-semibold">Entrance</th><th scope="col" className="px-3 py-2.5 text-right font-semibold">Merit score</th><th scope="col" className="px-3 py-2.5 font-semibold">Category</th><th scope="col" className="px-3 py-2.5 font-semibold">Category rank</th><th scope="col" className="px-3 py-2.5 font-semibold">Status</th>
            </tr></thead>
            <tbody>{rows.map((a) => (
              <tr key={a.id} className="border-b border-border last:border-0 hover:bg-background/60">
                <td className="px-3 py-2 tabular font-semibold text-navy">{a.rank}</td>
                <td className="px-3 py-2"><div className="flex items-center gap-2.5"><Avatar name={a.name} size="sm" /><div className="leading-tight"><p className="font-medium">{a.name}</p><p className="text-support text-subtle tabular">{a.no}</p></div></div></td>
                <td className="px-3 py-2 text-right tabular">{a.board}</td><td className="px-3 py-2 text-right tabular">{a.entrance}</td><td className="px-3 py-2 text-right tabular font-semibold">{a.score.toFixed(2)}</td>
                <td className="px-3 py-2"><Badge variant="neutral">{a.category}</Badge></td><td className="px-3 py-2 tabular">{a.catRank}</td>
                <td className="px-3 py-2"><StatusBadge status={statusOf(a)} /></td>
              </tr>))}
            </tbody>
          </table>
        </div>
      </Card>
      <ConfirmDialog open={confirm} onOpenChange={setConfirm} title="Publish merit list?" description={`${program}, ${round}: ${Math.min(nSeats, all.length)} selected and ${nWait} waitlisted applicants will be notified.`} confirmLabel="Publish" onConfirm={() => { setPublished(true); setConfirm(false); toast.success('Merit list published', 'Sample: nothing was sent to a server'); }} />
      <p className="mt-3 text-support text-subtle">{MOCK_NOTICE}</p>
    </>
  );
}
