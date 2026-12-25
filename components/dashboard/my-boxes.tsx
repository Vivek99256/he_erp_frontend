'use client';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { ArrowRight } from 'lucide-react';
import { Card } from '@/components/ui/card';
import { useLive } from '@/hooks/use-live';
import { useSession } from '@/hooks/use-session';
import { fmtInt } from '@/lib/mock/gen';
import { fetchMyBoxes, type BoxColumn } from '@/services/account-tools';
import { day, HEAD, inr, TABLE, TD, TH } from '@/features/finance/deposit/common';

const show = (c: BoxColumn, v: string | number | null | undefined) => {
  if (v === null || v === undefined || v === '') return '-';
  if (c.type === 'inr') return inr(Number(v));
  if (c.type === 'int') return fmtInt(Number(v));
  if (c.type === 'date') return day(String(v));
  return String(v);
};

/** The boxes the user chose in Dashboard setting (account menu), with live figures. Shows nothing when none are chosen. */
export function MyBoxes() {
  const { ready, institute_id, syear } = useLive(); const { data: session } = useSession();
  // the boxes depend on the user's menu rights, so one user's cached answer is never shown to the next
  const q = useQuery({ queryKey: ['live', 'my-boxes', session?.user.id, institute_id, syear], queryFn: fetchMyBoxes, enabled: ready, staleTime: 60_000, retry: false });
  const boxes = q.data?.boxes ?? [];
  if (!boxes.length) return null;
  return (
    <section aria-label="Dashboard boxes">
      <h2 className="mb-3 text-section text-navy">Today at a glance</h2>
      <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-2 xl:grid-cols-3">
        {boxes.map((b) => (
          <Card key={b.title} className="flex flex-col overflow-hidden pb-1">
            <div className="flex items-center justify-between gap-2 border-b border-border px-4 py-3">
              <h3 className="text-card-title text-navy">{b.title}</h3>
              {b.menu_id !== null && <Link href={`/m/${b.menu_id}`} className="inline-flex shrink-0 items-center gap-1 text-support font-medium text-primary hover:underline" aria-label={`Open ${b.title}`}>Open<ArrowRight className="size-3.5" aria-hidden /></Link>}
            </div>
            {b.stats.length > 0 && (
              <dl className="grid grid-cols-2 gap-3 px-4 pb-3 pt-3.5 sm:grid-cols-3">
                {b.stats.map((s) => <div key={s.label}><dt className="text-support text-text-secondary">{s.label}</dt><dd className="tabular text-lg font-semibold text-navy">{s.type === 'inr' ? inr(s.value) : fmtInt(s.value)}</dd></div>)}
              </dl>
            )}
            {b.columns.length > 0 && (b.rows.length === 0 ? <p className="px-4 pb-4 pt-1 text-sm text-text-secondary">{b.empty}</p> : (
              <div className="overflow-x-auto">
                <table className={TABLE}>
                  <thead className={HEAD}><tr>{b.columns.map((c) => <th key={c.key} className={`${TH} ${c.type === 'inr' || c.type === 'int' ? 'text-right' : ''}`}>{c.label}</th>)}</tr></thead>
                  <tbody className="divide-y divide-border">
                    {b.rows.map((r, i) => <tr key={i} className="odd:bg-transparent even:bg-background/40">{b.columns.map((c) => <td key={c.key} className={`${TD} ${c.type === 'inr' || c.type === 'int' ? 'text-right tabular' : ''}`}>{show(c, r[c.key])}</td>)}</tr>)}
                  </tbody>
                </table>
              </div>
            ))}
          </Card>
        ))}
      </div>
    </section>
  );
}
