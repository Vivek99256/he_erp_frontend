'use client';
import * as React from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
import { Field } from '@/components/ui/field';
import { Select } from '@/components/ui/select';
import { EmptyState, ErrorState } from '@/components/ui/states';
import { HEAD, inr, Loading, TABLE, TD, TH } from '@/features/finance/deposit/common';
import { useLive } from '@/hooks/use-live';
import { fetchBreakoffPreview, fetchBreakoffRollover, runBreakoffRollover } from '@/services/admin-year';
import { toast } from '@/stores/toast-store';
import { ConfirmPhrase } from './common';

/** Breakoff rollover: copy one month's fee breakoff to other months of the same year. */
export function BreakoffRolloverScreen() {
  const { ready, institute_id, syear } = useLive();
  const q = useQuery({ queryKey: ['live', 'breakoff-rollover', institute_id, syear], queryFn: fetchBreakoffRollover, enabled: ready, staleTime: 0, retry: false });
  if (!ready || q.isLoading) return <Loading />;
  if (q.error || !q.data) return <ErrorState description={(q.error as Error)?.message ?? 'Could not load'} onRetry={() => q.refetch()} />;
  return <Screen key={`${institute_id}:${syear}`} data={q.data} />;
}

function Screen({ data }: { data: Awaited<ReturnType<typeof fetchBreakoffRollover>> }) {
  const qc = useQueryClient();
  const { institute_id, syear } = useLive();
  const [source, setSource] = React.useState('');
  const [targets, setTargets] = React.useState<string[]>([]);
  const [preview, setPreview] = React.useState<{ source: string; targets: string[] } | null>(null);
  const [confirming, setConfirming] = React.useState(false);
  const plan = useQuery({
    queryKey: ['live', 'breakoff-preview', institute_id, syear, preview],
    queryFn: () => fetchBreakoffPreview(preview!.source, preview!.targets), enabled: !!preview, staleTime: 0, gcTime: 0, retry: false,
  });
  const choices = data.targets.filter((t) => t.id !== source);

  return (
    <div className="space-y-4">
      {!data.source.length && <Alert variant="info">There is no fee breakoff in this academic year to copy.</Alert>}
      {!data.targets.length && (
        <Alert variant="warning" title="No fee months are set up for this academic year">
          Add them under Fees Month Header (each header must be the name of a semester of this year), then come back to copy the breakoff.
        </Alert>
      )}
      <Card className="space-y-4 p-4">
        <div className="max-w-md">
          <Field label="Copy from">{(a) => <Select {...a} value={source} disabled={!data.source.length} placeholder="Choose the source month" onValueChange={(v) => { setSource(v); setPreview(null); setTargets((t) => t.filter((x) => x !== v)); }} options={data.source.map((m) => ({ value: m.id, label: `${m.label} (${m.rows} rows, ${inr(m.amount)})` }))} />}</Field>
        </div>
        <fieldset>
          <legend className="mb-1.5 text-sm font-medium">Copy to</legend>
          {!choices.length ? <p className="text-sm text-text-secondary">No month to copy to.</p> : (
            <div className="grid gap-2 sm:grid-cols-3 lg:grid-cols-4">
              {choices.map((m) => (
                <label key={m.id} className="flex items-center gap-2 rounded-control border border-border px-3 py-2 text-sm">
                  <Checkbox checked={targets.includes(m.id)} onCheckedChange={(v) => { setPreview(null); setTargets((s) => (v === true ? [...s, m.id] : s.filter((x) => x !== m.id))); }} />{m.label}
                </label>
              ))}
            </div>
          )}
        </fieldset>
        <div className="flex justify-end"><Button disabled={!source || !targets.length} loading={plan.isFetching} onClick={() => setPreview({ source, targets })}>Preview</Button></div>
      </Card>

      {preview && plan.error && <ErrorState description={(plan.error as Error).message} onRetry={() => plan.refetch()} />}
      {preview && plan.data && (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className={`${TABLE} min-w-[34rem]`}>
              <thead className={HEAD}><tr><th className={TH}>To</th><th className={`${TH} text-right`}>Rows to add</th><th className={`${TH} text-right`}>Amount</th><th className={`${TH} text-right`}>Already there</th></tr></thead>
              <tbody className="divide-y divide-border">
                {plan.data.months.map((m) => <tr key={m.id}><td className={TD}>{m.label}</td><td className={`${TD} text-right`}>{m.rows}</td><td className={`${TD} text-right`}>{inr(m.amount)}</td><td className={`${TD} text-right`}>{m.skipped}</td></tr>)}
              </tbody>
            </table>
          </div>
          <div className="flex justify-end border-t border-border p-3"><Button variant="destructive" disabled={!plan.data.total || plan.isFetching} onClick={() => setConfirming(true)}>Copy {plan.data.total} rows</Button></div>
        </Card>
      )}

      <Card className="overflow-hidden">
        <h3 className="border-b border-border px-4 py-2.5 text-sm font-semibold text-navy">Breakoff added today</h3>
        {!data.today.length ? <EmptyState title="Nothing added today" description="Rows added today appear here." /> : (
          <div className="max-h-96 overflow-auto">
            <table className={`${TABLE} min-w-[48rem]`}>
              <thead className={HEAD}><tr><th className={TH}>Month</th><th className={TH}>Fee head</th><th className={TH}>Quota</th><th className={TH}>Section</th><th className={TH}>Semester</th><th className={TH}>Admission year</th><th className={`${TH} text-right`}>Amount</th></tr></thead>
              <tbody className="divide-y divide-border">
                {data.today.map((r) => <tr key={r.id}><td className={TD}>{r.month}</td><td className={TD}>{r.head}</td><td className={TD}>{r.quota ?? '-'}</td><td className={TD}>{r.section ?? '-'}</td><td className={TD}>{r.standard ?? '-'}</td><td className={TD}>{r.admission_year}</td><td className={`${TD} text-right`}>{inr(r.amount)}</td></tr>)}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <ConfirmPhrase open={confirming} title="Copy the fee breakoff?" phrase={plan.data?.confirm ?? ''} confirmLabel="Copy breakoff" onClose={() => setConfirming(false)}
        onConfirm={async (typed) => {
          try {
            toast.success('Done', (await runBreakoffRollover(preview!.source, preview!.targets, typed)).message);
            setPreview(null); setTargets([]);
            qc.invalidateQueries({ queryKey: ['live', 'breakoff-rollover'] });
          } catch (err) { toast.error('Not copied', (err as Error).message); }
          setConfirming(false);
        }}>
        <p>{plan.data?.total} fee breakoff rows will be added. Students of those classes will be charged these amounts.</p>
      </ConfirmPhrase>
    </div>
  );
}
