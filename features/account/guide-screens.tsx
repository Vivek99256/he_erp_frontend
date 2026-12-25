'use client';
import * as React from 'react';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { ArrowRight, CheckCircle2, CircleDashed, CircleHelp, Database, MinusCircle } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Card } from '@/components/ui/card';
import { Field } from '@/components/ui/field';
import { Select } from '@/components/ui/select';
import { ErrorState, EmptyState } from '@/components/ui/states';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useLive } from '@/hooks/use-live';
import { fmtInt } from '@/lib/mock/gen';
import { fetchErpStatus, fetchImplementation, fetchOnboarding, type ModuleState } from '@/services/account-tools';
import { HEAD, Loading, Stat, TABLE, TD, TH } from '@/features/finance/deposit/common';

// ───────────────────────────── ERP status ─────────────────────────────

function ModuleBadge({ state }: { state: ModuleState }) {
  if (state === 'in_use') return <Badge variant="success"><CheckCircle2 className="size-3" aria-hidden />In use</Badge>;
  if (state === 'not_in_use') return <Badge variant="warning"><CircleDashed className="size-3" aria-hidden />Not in use yet</Badge>;
  return <Badge variant="neutral"><CircleHelp className="size-3" aria-hidden />Not measured</Badge>;
}

export function ErpStatusScreen() {
  const { ready, institute_id } = useLive();
  const [pct, setPct] = React.useState('50');
  const q = useQuery({ queryKey: ['live', 'erp-status', institute_id, pct], queryFn: () => fetchErpStatus(Number(pct)), enabled: ready, staleTime: 0, retry: false });
  const d = q.data;
  return (
    <div className="space-y-4">
      <p className="max-w-3xl text-sm text-text-secondary">How much of the institute&apos;s data is in the ERP, module by module. A module counts as in use when it holds data for at least the chosen share of the expected students, staff or classes.</p>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Field label="Share expected">{(a) => <Select id={a.id} value={pct} onValueChange={setPct} options={['25', '50', '75', '90', '100'].map((v) => ({ value: v, label: `${v}%` }))} />}</Field>
      </div>
      {q.isLoading || !ready ? <Loading /> : q.error ? <ErrorState description={(q.error as Error).message} onRetry={() => q.refetch()} /> : d && (
        <>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <Stat label="In use" value={fmtInt(d.summary.in_use)} tone="success" hint="Modules with enough data" />
            <Stat label="Not in use yet" value={fmtInt(d.summary.not_in_use)} hint="Below the chosen share" />
            <Stat label="Not measured" value={fmtInt(d.summary.not_measured)} hint={d.totals.students || d.totals.staff ? 'No target for these' : 'The client record has no student or staff total'} />
            <Stat label="Classes set up" value={fmtInt(d.totals.classes)} hint={`${fmtInt(d.totals.students)} students and ${fmtInt(d.totals.staff)} staff expected`} />
          </div>
          <Card className="overflow-hidden">
            <div className="overflow-x-auto">
              <table className={`${TABLE} min-w-[36rem]`}>
                <thead className={HEAD}><tr><th className={TH}>Module</th><th className={`${TH} text-right`}>Data held</th><th className={`${TH} text-right`}>Expected</th><th className={TH}>Status</th></tr></thead>
                <tbody className="divide-y divide-border">
                  {d.modules.map((m) => (
                    <tr key={m.module} className="hover:bg-background/60">
                      <td className={`${TD} font-medium text-navy`}>{m.module}</td>
                      <td className={`${TD} text-right`}>{fmtInt(m.count)} <span className="text-support text-text-secondary">{m.unit}</span></td>
                      <td className={`${TD} text-right`}>{m.expected === null ? '-' : fmtInt(m.expected)}</td>
                      <td className={TD}><ModuleBadge state={m.status} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        </>
      )}
    </div>
  );
}

// ───────────────────────────── Implementation ─────────────────────────────

export function ImplementationScreen() {
  const { ready, institute_id } = useLive();
  const q = useQuery({ queryKey: ['live', 'implementation', institute_id], queryFn: fetchImplementation, enabled: ready, staleTime: 0 });
  const d = q.data;
  return (
    <div className="space-y-4">
      <p className="max-w-3xl text-sm text-text-secondary">The usual order of setting an institute up. Each step shows how much data it already holds; open the page to add more.</p>
      {q.isLoading || !ready ? <Loading /> : q.error ? <ErrorState description={(q.error as Error).message} onRetry={() => q.refetch()} /> : d && (
        <>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4"><Stat label="Steps done" value={`${d.done} of ${d.total}`} tone={d.done === d.total ? 'success' : undefined} hint="A step is done once it holds data" /></div>
          <Card className="overflow-hidden">
            <ol className="divide-y divide-border">
              {d.steps.map((s) => (
                <li key={s.no} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
                  <div className="flex min-w-0 items-start gap-3">
                    <span className="mt-0.5 inline-flex size-6 shrink-0 items-center justify-center rounded-full bg-primary-soft text-support font-semibold text-primary">{s.no}</span>
                    <div className="min-w-0"><p className="font-medium text-navy">{s.title}</p><p className="text-support text-text-secondary">{s.what}</p></div>
                  </div>
                  <div className="flex items-center gap-3">
                    {s.done ? <Badge variant="success"><CheckCircle2 className="size-3" aria-hidden />{fmtInt(s.count)} added</Badge> : <Badge variant="warning"><CircleDashed className="size-3" aria-hidden />Nothing yet</Badge>}
                    {s.menu_id && <Link href={`/m/${s.menu_id}`} className="inline-flex items-center gap-1 text-sm font-medium text-primary hover:underline">Open<ArrowRight className="size-3.5" aria-hidden /></Link>}
                  </div>
                </li>
              ))}
            </ol>
          </Card>
        </>
      )}
    </div>
  );
}

// ───────────────────────────── Onboarding ─────────────────────────────

export function OnboardingScreen() {
  const { ready, institute_id } = useLive();
  const [type, setType] = React.useState('all');
  const q = useQuery({ queryKey: ['live', 'onboarding', institute_id], queryFn: fetchOnboarding, enabled: ready, staleTime: 0 });
  const pages = React.useMemo(() => (q.data?.pages ?? []).filter((p) => type === 'all' || p.type === type), [q.data, type]);
  const areas = React.useMemo(() => {
    const m = new Map<string, typeof pages>();
    for (const p of pages) m.set(p.area, [...(m.get(p.area) ?? []), p]);
    return [...m.entries()].sort((a, b) => a[0].localeCompare(b[0]));
  }, [pages]);
  const s = q.data?.summary;
  return (
    <div className="space-y-4">
      <p className="max-w-3xl text-sm text-text-secondary">Every page you can open that keeps its own data, grouped by area, with whether this institute has entered any data in it yet. Open a page to start filling it.</p>
      <Tabs value={type} onValueChange={setType}>
        <TabsList><TabsTrigger value="all">All</TabsTrigger><TabsTrigger value="Master">Masters</TabsTrigger><TabsTrigger value="Entry">Entries</TabsTrigger><TabsTrigger value="Report">Reports</TabsTrigger></TabsList>
      </Tabs>
      {q.isLoading || !ready ? <Loading /> : q.error ? <ErrorState description={(q.error as Error).message} onRetry={() => q.refetch()} /> : (
        <>
          {s && <div className="grid gap-3 sm:grid-cols-3"><Stat label="Has data" value={fmtInt(s.has_data)} tone="success" /><Stat label="Empty" value={fmtInt(s.empty)} hint="Nothing entered yet" /><Stat label="Not checked" value={fmtInt(s.unknown)} hint="No table to look in" /></div>}
          {areas.length === 0 ? <Card><EmptyState title="No pages" description="No page of this kind is open to you." /></Card> : areas.map(([area, list]) => (
            <Card key={area} className="overflow-hidden">
              <div className="flex items-center gap-2 border-b border-border bg-background px-4 py-2.5 font-semibold text-navy"><Database className="size-4 text-text-secondary" aria-hidden />{area}<span className="text-support font-normal text-text-secondary">{list.length} pages</span></div>
              <ul className="divide-y divide-border">
                {list.map((p) => (
                  <li key={p.menu_id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-2.5">
                    <span className="min-w-0"><Link href={`/m/${p.menu_id}`} className="font-medium text-primary hover:underline">{p.name}</Link><span className="ml-2 text-support text-text-secondary">{p.type}</span></span>
                    {p.status === 'has_data' ? <Badge variant="success"><CheckCircle2 className="size-3" aria-hidden />Has data</Badge> : p.status === 'empty' ? <Badge variant="warning"><CircleDashed className="size-3" aria-hidden />Empty</Badge> : <Badge variant="neutral"><MinusCircle className="size-3" aria-hidden />Not checked</Badge>}
                  </li>
                ))}
              </ul>
            </Card>
          ))}
        </>
      )}
    </div>
  );
}

// ───────────────────────────── Device check ─────────────────────────────

interface Check { label: string; need: string; value: string; ok: boolean }

function detect(): Check[] {
  const ua = navigator.userAgent;
  const os = /Windows/i.test(ua) ? 'Windows' : /Android/i.test(ua) ? 'Android' : /iPhone|iPad|iPod/i.test(ua) ? 'iOS' : /Mac OS X/i.test(ua) ? 'Mac' : /Linux/i.test(ua) ? 'Linux' : 'Unknown';
  const m = ua.match(/(Edg|Chrome|Firefox|Safari)\/(\d+)/i);
  const browser = m ? `${m[1] === 'Edg' ? 'Edge' : m[1]} ${m[2]}` : 'Unknown';
  const ver = m ? Number(m[2]) : 0;
  const okBrowser = m ? (/Chrome|Edg/i.test(m[1]) ? ver >= 100 : /Firefox/i.test(m[1]) ? ver >= 100 : ver >= 15) : false;
  const storage = (() => { try { localStorage.setItem('__t', '1'); localStorage.removeItem('__t'); return true; } catch { return false; } })();
  return [
    { label: 'Operating system', need: 'Windows, Mac, iOS, Android or Linux', value: os, ok: os !== 'Unknown' },
    { label: 'Browser', need: 'A recent Chrome, Edge, Firefox or Safari', value: browser, ok: okBrowser },
    { label: 'Cookies', need: 'Enabled', value: navigator.cookieEnabled ? 'Enabled' : 'Disabled', ok: navigator.cookieEnabled },
    { label: 'Local storage', need: 'Available', value: storage ? 'Available' : 'Blocked', ok: storage },
    { label: 'Modern web features', need: 'Fetch, Promise and WebSocket supported', value: typeof fetch === 'function' && typeof Promise !== 'undefined' && typeof WebSocket !== 'undefined' ? 'Supported' : 'Missing', ok: typeof fetch === 'function' && typeof Promise !== 'undefined' && typeof WebSocket !== 'undefined' },
    { label: 'Screen', need: 'At least 360 px wide', value: `${window.screen.width} x ${window.screen.height}`, ok: window.screen.width >= 360 },
    { label: 'Internet connection', need: 'Online', value: navigator.onLine ? 'Online' : 'Offline', ok: navigator.onLine },
  ];
}

export function DeviceCheckScreen() {
  const [checks, setChecks] = React.useState<Check[]>([]);
  const [server, setServer] = React.useState<'checking' | 'ok' | 'fail'>('checking');
  React.useEffect(() => {
    setChecks(detect());
    fetch('/api/session', { cache: 'no-store' }).then((r) => setServer(r.ok ? 'ok' : 'fail')).catch(() => setServer('fail'));
  }, []);
  const all: Check[] = [...checks, { label: 'ERP server', need: 'Reachable', value: server === 'checking' ? 'Checking' : server === 'ok' ? 'Reachable' : 'Not reachable', ok: server === 'ok' }];
  return (
    <div className="space-y-4">
      <p className="max-w-3xl text-sm text-text-secondary">Checks that this device and browser can run the ERP. Nothing is sent anywhere; the checks run in your browser.</p>
      <Card className="overflow-hidden">
        <table className={`${TABLE} min-w-[34rem]`}>
          <thead className={HEAD}><tr><th className={TH}>Check</th><th className={TH}>Needed</th><th className={TH}>This device</th><th className={TH}>Result</th></tr></thead>
          <tbody className="divide-y divide-border">
            {all.map((c) => (
              <tr key={c.label}>
                <td className={`${TD} font-medium text-navy`}>{c.label}</td><td className={TD}>{c.need}</td><td className={TD}>{c.value}</td>
                <td className={TD}>{c.value === 'Checking' ? <Badge variant="neutral"><CircleDashed className="size-3" aria-hidden />Checking</Badge> : c.ok ? <Badge variant="success"><CheckCircle2 className="size-3" aria-hidden />Pass</Badge> : <Badge variant="danger"><MinusCircle className="size-3" aria-hidden />Fix this</Badge>}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>
    </div>
  );
}
