'use client';
import * as React from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Printer, Search } from 'lucide-react';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { EmptyState, ErrorState } from '@/components/ui/states';
import { THEAD, th, Loading } from '@/features/hrms/shared';
import { fmtInt } from '@/lib/mock/gen';
import { fetchAttainment, saveAttainmentWeights, type FeedbackSource } from '@/services/obe';
import { toast } from '@/stores/toast-store';
import { num, useClassSubject } from './common';

const SOURCES: { id: FeedbackSource; label: string }[] = [{ id: 'alumni', label: 'Alumni' }, { id: 'hod', label: 'HOD' }, { id: 'principal', label: 'Principal' }, { id: 'employer', label: 'Employers' }];
const sourceLabel = (k: FeedbackSource) => SOURCES.find((s) => s.id === k)?.label ?? k;

export function AttainmentScreen() {
  const qc = useQueryClient();
  const f = useClassSubject();
  const [sources, setSources] = React.useState<FeedbackSource[]>(SOURCES.map((s) => s.id));
  const [weight, setWeight] = React.useState('');
  const [savingWeight, setSavingWeight] = React.useState(false);
  const [key, setKey] = React.useState<{ std: string; sub: string } | null>(null);
  React.useEffect(() => { setKey(null); }, [f.std, f.sub]);
  const q = useQuery({ queryKey: ['live', 'obe-attainment', key, sources], queryFn: () => fetchAttainment({ standard_id: key!.std, subject_id: key!.sub, sources: sources.length ? sources.join(',') : 'none' }), enabled: !!key, staleTime: 0 });
  const d = q.data;
  React.useEffect(() => { if (d) setWeight(String(d.weights.direct)); }, [d?.weights.direct]); // eslint-disable-line react-hooks/exhaustive-deps
  const weightNum = Number(weight);
  const weightOk = weight.trim() !== '' && Number.isInteger(weightNum) && weightNum >= 0 && weightNum <= 100;
  const saveWeight = async () => {
    setSavingWeight(true);
    try { const res = await saveAttainmentWeights(weightNum); toast.success('Weights saved', res.message); qc.invalidateQueries({ queryKey: ['live', 'obe-attainment'] }); }
    catch (err) { toast.error('Not saved', (err as Error).message); } finally { setSavingWeight(false); }
  };
  const feedbackTotal = d ? Object.values(d.indirect.feedback as Record<string, number>).reduce((a, b) => a + b, 0) : 0;

  return (
    <div className="space-y-4">
      <p className="no-print text-sm text-text-secondary">How well students reached each course outcome, and what that means for each programme outcome. Worked out from the marks of exam parts tagged with a course outcome.</p>
      {f.lk.error ? <Card className="no-print"><ErrorState description={(f.lk.error as Error).message} onRetry={() => f.lk.refetch()} /></Card> : (
        <div className="no-print grid gap-3 sm:grid-cols-2 lg:grid-cols-4">{f.picker}<div className="flex items-end"><Button type="button" disabled={!f.complete} onClick={() => setKey({ std: f.std, sub: f.sub })}><Search className="size-3.5" />Show report</Button></div></div>
      )}
      {!key ? <Card className="no-print"><EmptyState title="Choose a semester and subject" description="Pick them to see the attainment report." /></Card>
        : q.isLoading ? <Card><Loading /></Card>
        : q.error ? <Card><ErrorState description={(q.error as Error).message} onRetry={() => q.refetch()} /></Card>
        : d && (
          <div className="space-y-4">
            <Card className="space-y-3 p-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div><h2 className="text-lg font-semibold text-navy">{d.course.subject ?? 'Subject'}</h2><p className="text-sm text-text-secondary">{d.course.standard} · {fmtInt(d.enrolled)} students enrolled</p></div>
                <Button className="no-print" variant="outline" onClick={() => window.print()}><Printer className="size-3.5" />Print</Button>
              </div>
              {d.course.detail ? (
                <dl className="grid gap-x-6 gap-y-2 text-sm sm:grid-cols-2 lg:grid-cols-3">
                  {[['Academic year', d.course.detail.academic_year], ['Programme', d.course.detail.programme], ['Course code', d.course.detail.course_code], ['Code as per NBA file', d.course.detail.course_code_nba], ['Course coordinator', d.course.detail.course_coordinator], ['Teachers', d.course.detail.subject_teachers]].map(([k, v]) => (
                    <div key={k}><dt className="text-support text-text-secondary">{k}</dt><dd className="font-medium text-foreground">{v || '-'}</dd></div>
                  ))}
                </dl>
              ) : <p className="no-print text-sm text-text-secondary">No course details are added for this class and subject (Add OBE Course Detail).</p>}
            </Card>

            {d.cos.length === 0 ? <Card><EmptyState title="No course outcomes" description="Add course outcomes for this class and subject, and tag exam parts with them." /></Card> : (
              <>
                {!d.level_scale_ok && <Alert variant="warning" title="Levels cannot be worked out">Map a grade scale whose grades are the levels 3, 2, 1, 0 to this class (Grade mapping). The marks per outcome are shown below.</Alert>}
                {d.level_scale_ok && (
                  <Card className="overflow-hidden">
                    <div className="border-b border-border px-4 py-3 text-sm font-semibold text-navy">Course outcome attainment</div>
                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-sm tabular">
                        <thead className={THEAD}><tr><th className={th}>Level</th>{d.cos.map((c) => <th key={c.id} className={`${th} text-right`} title={c.title}>{c.code}</th>)}</tr></thead>
                        <tbody className="divide-y divide-border">
                          {d.levels.map((l) => (
                            <tr key={l}><td className="px-4 py-2 font-medium">Level {l}</td>{d.cos.map((c) => { const n = c.levels[String(l)] ?? 0; return <td key={c.id} className="px-4 py-2 text-right">{fmtInt(n)}<span className="ml-1 text-support text-text-secondary">({c.counted ? ((n * 100) / c.counted).toFixed(1) : '0.0'}%)</span></td>; })}</tr>
                          ))}
                          <tr className="text-text-secondary"><td className="px-4 py-2">Students counted</td>{d.cos.map((c) => <td key={c.id} className="px-4 py-2 text-right">{fmtInt(c.counted)}</td>)}</tr>
                          <tr className="bg-background font-semibold text-navy"><td className="px-4 py-2">CO attainment (out of {Math.max(...d.levels)})</td>{d.cos.map((c) => <td key={c.id} className="px-4 py-2 text-right">{num(c.attainment)}</td>)}</tr>
                        </tbody>
                      </table>
                    </div>
                    <div className="border-t border-border px-4 py-3 text-sm">Average course outcome attainment: <span className="font-semibold text-navy">{num(d.course_attainment)}</span></div>
                  </Card>
                )}

                <Card className="overflow-hidden">
                  <div className="border-b border-border px-4 py-3 text-sm font-semibold text-navy">Programme outcome attainment</div>
                  <div className="no-print space-y-3 border-b border-border px-4 py-3">
                    <div className="flex flex-wrap items-end gap-x-6 gap-y-3">
                      <fieldset className="space-y-1.5">
                        <legend className="text-sm font-medium text-foreground">Indirect assessment from feedback of</legend>
                        <div className="flex flex-wrap gap-x-4 gap-y-1">
                          {SOURCES.map((s) => (
                            <label key={s.id} className="flex items-center gap-2 text-sm"><Checkbox checked={sources.includes(s.id)} onCheckedChange={(v) => setSources((cur) => (v === true ? [...cur, s.id] : cur.filter((x) => x !== s.id)))} />{s.label}{d.indirect.feedback && (d.indirect.feedback as Record<string, number>)[s.id] ? <span className="text-support text-text-secondary">({(d.indirect.feedback as Record<string, number>)[s.id]})</span> : null}</label>
                          ))}
                        </div>
                      </fieldset>
                      <div className="flex items-end gap-2">
                        <label className="space-y-1.5 text-sm font-medium text-foreground">Direct share (%)
                          <Input type="number" inputMode="numeric" min={0} max={100} step={1} className="w-24" value={weight} onChange={(e) => setWeight(e.target.value)} aria-label="Direct share in percent" />
                        </label>
                        <Button type="button" variant="outline" loading={savingWeight} disabled={!weightOk || weightNum === d.weights.direct} onClick={saveWeight}>Save weights</Button>
                      </div>
                    </div>
                    <p className="text-support text-text-secondary">Final attainment = {d.weights.direct}% direct (marks) + {d.weights.indirect}% indirect (feedback). The weights apply to the whole institute.{sources.length === 0 ? ' No feedback source is chosen, so the final figure is the direct one.' : feedbackTotal === 0 ? ' No feedback is entered for this programme in this academic year, so the final figure is the direct one.' : ''}</p>
                  </div>
                  {d.pos.length === 0 ? <EmptyState title="No programme outcomes" description="Add programme outcomes and map them in CO to PO mapping." /> : (
                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-sm tabular">
                        <thead className={THEAD}><tr><th className={th} />{d.pos.map((p) => <th key={p.id} className={`${th} text-right`} title={p.title}>{p.code}</th>)}</tr></thead>
                        <tbody className="divide-y divide-border">
                          <tr><td className="px-4 py-2 font-medium">Direct attainment (marks)</td>{d.pos.map((p) => <td key={p.id} className="px-4 py-2 text-right font-semibold text-navy">{num(p.attainment)}</td>)}</tr>
                          <tr><td className="px-4 py-2 font-medium">Indirect (feedback rating out of 5)</td>{d.pos.map((p) => (
                            <td key={p.id} className="px-4 py-2 text-right" title={p.indirect.by_kind.map((b) => `${sourceLabel(b.kind)} ${b.average.toFixed(2)} (${b.responses})`).join(', ')}>
                              {p.indirect.average == null ? '-' : <>{num(p.indirect.average)}{p.indirect.level != null && <span className="ml-1 text-support text-text-secondary">L{p.indirect.level}</span>}</>}
                            </td>
                          ))}</tr>
                          <tr className="bg-background font-semibold text-navy"><td className="px-4 py-2">Final attainment (out of {d.levels.length ? Math.max(...d.levels) : 3})</td>{d.pos.map((p) => <td key={p.id} className="px-4 py-2 text-right">{num(p.final)}{p.basis === 'direct' && feedbackTotal > 0 && <span className="ml-1 text-support font-normal text-text-secondary">direct only</span>}</td>)}</tr>
                          <tr><td className="px-4 py-2 font-medium">Average mapping strength</td>{d.pos.map((p) => <td key={p.id} className="px-4 py-2 text-right">{num(p.strength)}</td>)}</tr>
                          <tr className="text-text-secondary"><td className="px-4 py-2">Course outcomes mapped</td>{d.pos.map((p) => <td key={p.id} className="px-4 py-2 text-right">{p.mapped_cos}</td>)}</tr>
                        </tbody>
                      </table>
                    </div>
                  )}
                </Card>

                <Card className="overflow-hidden">
                  <div className="border-b border-border px-4 py-3 text-sm font-semibold text-navy">Student-wise marks by course outcome</div>
                  {d.students.length === 0 ? <EmptyState title="No marks yet" description="No marks are entered for exam parts tagged with these course outcomes." /> : (
                    <div className="max-h-[60vh] overflow-auto">
                      <table className="w-full text-left text-sm tabular">
                        <thead className={`${THEAD} sticky top-0`}><tr><th className={th}>Enrolment no.</th><th className={th}>Student</th><th className={th}>Div</th>{d.cos.map((c) => <th key={c.id} className={`${th} text-right`} title={c.title}>{c.code}</th>)}</tr></thead>
                        <tbody className="divide-y divide-border">
                          {d.students.map((s) => (
                            <tr key={s.id} className="hover:bg-background/60">
                              <td className="px-4 py-2 text-text-secondary">{s.enrollment_no ?? '-'}</td><td className="px-4 py-2 font-medium text-navy">{s.name}</td><td className="px-4 py-2">{s.division ?? '-'}</td>
                              {d.cos.map((c) => { const x = s.cells[String(c.id)]; return <td key={c.id} className="px-4 py-2 text-right">{x ? <>{x.percent == null ? '-' : `${x.percent.toFixed(0)}%`}{x.level != null && <span className="ml-1 text-support text-text-secondary">L{x.level}</span>}</> : '-'}</td>; })}
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </Card>
                <p className="text-support text-text-secondary">A student&apos;s level for an outcome comes from the percentage of marks on all exam parts tagged with it, read against the class&apos;s grade scale. Outcome attainment is the average level of the students counted. A programme outcome&apos;s direct attainment is the mapping-weighted average of the outcomes mapped to it. Its indirect attainment is the average feedback rating (out of 5) of each chosen source, averaged across sources, read as a percentage on the same grade scale. Final attainment is the weighted sum of the two; where no feedback exists for an outcome it stays the direct figure. Exempt parts (EX, N.A.) are left out; absent counts as 0.</p>
              </>
            )}
          </div>
        )}
    </div>
  );
}
