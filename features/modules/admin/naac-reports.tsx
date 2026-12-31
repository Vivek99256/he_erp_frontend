'use client';
import * as React from 'react';
import { useQuery } from '@tanstack/react-query';
import { ExternalLink, Pencil, Printer } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { Field } from '@/components/ui/field';
import { Select } from '@/components/ui/select';
import { EmptyState, ErrorState } from '@/components/ui/states';
import { HEAD, Loading, TABLE, TD, TH } from '@/features/finance/deposit/common';
import { useLive } from '@/hooks/use-live';
import { fetchNaacReport, fetchNaacScore, type NaacReportItem } from '@/services/admin-naac';
import { AVAILABILITY, NaacMetricEditor } from './naac-metric';
import { useNaacTree } from './naac-screen';
import { HtmlPreview, printHtml } from './html-editor';

const availabilityLabel = (v: string | null) => AVAILABILITY.find((a) => a.value === v)?.label ?? '-';
const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);

/** NAAC Score Report: every metric's score and the weighted result of each criterion. */
export function NaacScoreScreen() {
  const { ready, institute_id } = useLive();
  const q = useQuery({ queryKey: ['live', 'naac-score', institute_id], queryFn: fetchNaacScore, enabled: ready, staleTime: 0, retry: false });
  if (!ready || q.isLoading) return <Loading />;
  if (q.error || !q.data) return <ErrorState description={(q.error as Error)?.message ?? 'Could not load'} onRetry={() => q.refetch()} />;
  const rows = q.data;
  const sum = (k: 'metrics' | 'score' | 'max' | 'weightage' | 'weighted') => Math.round(rows.reduce((t, r) => t + r[k], 0) * 100) / 100;
  return (
    <div className="space-y-4">
      <Card className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className={`${TABLE} min-w-[44rem]`}>
            <thead className={HEAD}><tr><th className={TH}>Criterion</th><th className={`${TH} text-right`}>No. of standards</th><th className={`${TH} text-right`}>Score</th><th className={`${TH} text-right`}>Maximum marks</th><th className={`${TH} text-right`}>Weightage</th><th className={`${TH} text-right`}>Weighted score</th></tr></thead>
            <tbody className="divide-y divide-border">
              {rows.map((r) => (
                <tr key={r.id}><td className={`${TD} font-medium`}>{r.title}</td><td className={`${TD} text-right`}>{r.metrics}</td><td className={`${TD} text-right`}>{r.score}</td><td className={`${TD} text-right`}>{r.max}</td><td className={`${TD} text-right`}>{r.weightage}</td><td className={`${TD} text-right font-semibold`}>{r.weighted}</td></tr>
              ))}
            </tbody>
            <tfoot className={HEAD}><tr><td className={TH}>Total</td><td className={`${TH} text-right`}>{sum('metrics')}</td><td className={`${TH} text-right`}>{sum('score')}</td><td className={`${TH} text-right`}>{sum('max')}</td><td className={`${TH} text-right`}>{sum('weightage')}</td><td className={`${TH} text-right`}>{sum('weighted')}</td></tr></tfoot>
          </table>
        </div>
      </Card>
      {rows.map((c) => (
        <Card key={c.id} className="p-3">
          <details>
            <summary className="cursor-pointer text-sm font-semibold text-navy">{c.title} <span className="font-normal text-text-secondary">· {c.score} of {c.max}</span></summary>
            <div className="mt-2 grid gap-3 md:grid-cols-2">
              {c.sections.map((s) => (
                <div key={s.id} className="rounded-control border border-border p-3">
                  <p className="mb-1 text-sm font-medium">{s.title}</p>
                  {s.metrics.length === 0 ? <p className="text-support text-text-secondary">No standards.</p> : (
                    <ul className="space-y-1">
                      {s.metrics.map((m) => <li key={m.id} className="flex items-center justify-between gap-2 text-sm"><span>{m.title}</span><Badge variant={m.score ? 'success' : 'neutral'} className="tabular">{m.score}</Badge></li>)}
                    </ul>
                  )}
                </div>
              ))}
            </div>
          </details>
        </Card>
      ))}
    </div>
  );
}

const reportHtml = (items: NaacReportItem[]) => items.map((i) => `<section><p style="color:#555;margin:0">${esc(i.path.join(' › '))}</p><h2 style="margin:4px 0">${esc(i.title)}${i.score === null ? '' : ` (score ${i.score})`}</h2>${i.details}${
  i.documents.length ? `<table border="1" cellpadding="6" style="border-collapse:collapse;width:100%"><tr><th align="left">Document</th><th>Available</th><th>File</th></tr>${i.documents.map((d) => `<tr><td>${esc(d.title ?? '')}</td><td>${esc(availabilityLabel(d.availability))}</td><td>${d.url ? `<a href="${esc(d.url)}">${esc(d.file ?? 'File')}</a>` : '-'}</td></tr>`).join('')}</table>` : ''}</section>`).join('<hr>');

/** NAAC Master Report: everything filled in under one criterion or section. */
export function NaacReportScreen() {
  const { ready, institute_id } = useLive();
  const tree = useNaacTree();
  const [menu, setMenu] = React.useState('');
  const [editing, setEditing] = React.useState<number | null>(null);
  const q = useQuery({ queryKey: ['live', 'naac-report', institute_id, menu], queryFn: () => fetchNaacReport(Number(menu)), enabled: ready && !!menu, staleTime: 0, retry: false });
  const options = (tree.data ?? []).filter((n) => n.level <= 2);
  // list each section under its criterion
  const ordered = options.filter((n) => n.level === 1).flatMap((c) => [c, ...options.filter((n) => n.parent_id === c.id)]);
  if (tree.error) return <ErrorState description={(tree.error as Error).message} onRetry={() => tree.refetch()} />;
  return (
    <div className="space-y-4">
      <Card className="flex flex-wrap items-end justify-between gap-3 p-3.5">
        <div className="w-full max-w-xl">
          <Field label="Criterion">{(a) => <Select {...a} value={menu} onValueChange={setMenu} placeholder={tree.isLoading ? 'Loading…' : 'Choose a criterion or section'} options={ordered.map((n) => ({ value: String(n.id), label: n.level === 1 ? n.title : `   ${n.title}` }))} />}</Field>
        </div>
        <Button variant="outline" disabled={!q.data?.length} onClick={() => printHtml(reportHtml(q.data!))}><Printer className="size-3.5" />Print</Button>
      </Card>
      {!menu ? <Card><EmptyState title="Choose a criterion" description="The report shows the scores, write-ups and documents entered under it." /></Card>
        : q.isLoading ? <Loading /> : q.error ? <ErrorState description={(q.error as Error).message} onRetry={() => q.refetch()} />
        : !q.data?.length ? <Card><EmptyState title="Nothing filled in yet" description="Enter scores, write-ups or documents on the NAAC screen." /></Card>
        : q.data.map((i) => (
          <Card key={i.id} className="space-y-3 p-4">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <p className="text-support text-text-secondary">{i.path.join(' › ')}</p>
                <h3 className="text-section text-navy">{i.title}</h3>
              </div>
              <div className="flex items-center gap-2">
                {i.score !== null && <Badge variant="info">Score {i.score}</Badge>}
                <Button size="sm" variant="outline" onClick={() => setEditing(i.id)}><Pencil className="size-3.5" />Edit</Button>
              </div>
            </div>
            {i.details.trim() ? <HtmlPreview title={`Write-up of ${i.title}`} html={i.details} max={420} /> : <p className="text-sm text-text-secondary">No write-up.</p>}
            {i.documents.length > 0 && (
              <div className="overflow-x-auto rounded-control border border-border">
                <table className={`${TABLE} min-w-[32rem]`}>
                  <thead className={HEAD}><tr><th className={TH}>Document</th><th className={TH}>Available</th><th className={TH}>File</th></tr></thead>
                  <tbody className="divide-y divide-border">
                    {i.documents.map((d) => (
                      <tr key={d.upload_id}><td className={TD}>{d.title}</td><td className={TD}>{availabilityLabel(d.availability)}</td>
                        <td className={TD}>{d.url ? <a href={d.url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-primary hover:underline"><ExternalLink className="size-3.5" />View</a> : '-'}</td></tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Card>
        ))}
      <Dialog open={editing !== null} onOpenChange={(o) => !o && setEditing(null)}>
        <DialogContent title="Edit criterion" size="lg">{editing !== null && <NaacMetricEditor id={editing} onRemoved={() => setEditing(null)} />}</DialogContent>
      </Dialog>
    </div>
  );
}
