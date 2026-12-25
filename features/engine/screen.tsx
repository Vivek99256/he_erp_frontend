'use client';
import * as React from 'react';
import { useRouter } from 'next/navigation';
import { Play } from 'lucide-react';
import { PageHeader } from '@/components/layout/page-header';
import { MetricCard } from '@/components/cards/cards';
import { Alert } from '@/components/ui/alert';
import { StatusBadge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Progress } from '@/components/ui/progress';
import { Select } from '@/components/ui/select';
import { DatePicker, DateRangePicker, type DateRange } from '@/components/ui/pickers';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useUIStore } from '@/stores/ui-store';
import { useSession } from '@/hooks/use-session';
import { LiveListBody } from './live-list';
import { toast } from '@/stores/toast-store';
import { MOCK_NOTICE } from '@/lib/mock/gen';
import type { MenuItem } from '@/types';
import { DataBlock } from './data-block';
import { FormView } from './form-view';
import { genRows } from './rows';
import type { Banner, CardsSpec, FieldSpec, ListSpec, ReportSpec, ScreenSpec } from './types';

const STATUS_TEXT: Record<NonNullable<MenuItem['status']>, Banner | null> = {
  ready: null,
  partial: { variant: 'info', title: 'Design preview', text: 'The backend for this feature is still to be ported into he_erp (see migration source map, section 5). This screen shows the intended design with sample data.' },
  stub: { variant: 'info', title: 'Design preview', text: 'In the reference app this screen keeps its data locally. It needs a real API before it can be used.' },
  placeholder: { variant: 'warning', title: 'Not built yet', text: 'This feature is marked coming soon in the reference app and has no backend. The screen shows a proposed design only.' },
  gap: { variant: 'warning', title: 'No legacy module found', text: 'No matching module was identified in he_erp. This is a proposed design. Confirm the scope with the owner before building.' },
};

function useSeed(id: string) {
  const institutionId = useUIStore((s) => s.institutionId); const year = useUIStore((s) => s.academicYear);
  return `${id}|${institutionId}|${year}`;
}

function SampleListBody({ spec, id }: { spec: ListSpec; id: string }) {
  const seed = useSeed(id);
  const rows = React.useMemo(() => spec.rows ?? genRows(spec.cols, spec.count ?? 36, seed), [spec, seed]);
  return <DataBlock spec={spec} rows={rows} loading={false} />;
}

/** Real data when the backend is connected and the screen has a `live` source; otherwise the generated sample rows. */
function ListBody({ spec, id }: { spec: ListSpec; id: string }) {
  const { data: session } = useSession();
  if (spec.live && !session) return <DataBlock spec={spec} rows={[]} loading />;
  if (spec.live && session?.live) return <LiveListBody spec={spec} opId={id} />;
  return <SampleListBody spec={spec} id={id} />;
}

/** Report: filter bar -> Run -> KPIs + chart + table. Filters named like a column narrow the generated rows. */
function ReportBody({ spec, id }: { spec: ReportSpec; id: string }) {
  const baseSeed = useSeed(id);
  const [values, setValues] = React.useState<Record<string, any>>({});
  const [applied, setApplied] = React.useState<Record<string, any>>({});
  const [run, setRun] = React.useState(0);
  const rows = React.useMemo(() => {
    const all = spec.rows ?? genRows(spec.cols, spec.count ?? 48, `${baseSeed}|${run}`);
    return all.filter((r) => Object.entries(applied).every(([k, v]) => !v || v === '__all' || typeof v !== 'string' || !(k in r) || String(r[k]) === v));
  }, [spec, baseSeed, run, applied]);
  const control = (fl: FieldSpec, a: { id: string }) => {
    const v = values[fl.name];
    if (fl.kind === 'select') return <Select id={a.id} value={v ?? '__all'} onValueChange={(x) => setValues((s) => ({ ...s, [fl.name]: x }))} options={[{ value: '__all', label: 'All' }, ...(fl.options ?? []).map((o) => ({ value: o, label: o }))]} />;
    if (fl.kind === 'date') return <DatePicker id={a.id} value={v} onValueChange={(x) => setValues((s) => ({ ...s, [fl.name]: x }))} />;
    if (fl.kind === 'daterange') return <DateRangePicker id={a.id} value={(v ?? {}) as DateRange} onValueChange={(x) => setValues((s) => ({ ...s, [fl.name]: x }))} />;
    return <Input id={a.id} value={v ?? ''} onChange={(e) => setValues((s) => ({ ...s, [fl.name]: e.target.value }))} placeholder={fl.placeholder} />;
  };
  return (
    <div className="space-y-4">
      <Card className="p-4">
        <form className="grid grid-cols-1 items-end gap-3 sm:grid-cols-2 lg:grid-cols-4" onSubmit={(e) => { e.preventDefault(); setApplied(values); setRun((n) => n + 1); }}>
          {spec.filters.map((fl) => <Field key={fl.name} label={fl.label}>{(a) => control(fl, a)}</Field>)}
          <div className="flex gap-2"><Button type="submit"><Play />Run report</Button><Button type="button" variant="ghost" onClick={() => { setValues({}); setApplied({}); setRun((n) => n + 1); }}>Reset</Button></div>
        </form>
      </Card>
      <DataBlock spec={spec} rows={rows} loading={false} />
    </div>
  );
}

function CardsBody({ spec }: { spec: CardsSpec }) {
  const router = useRouter();
  const cols = spec.columns === 2 ? 'lg:grid-cols-2' : spec.columns === 4 ? 'md:grid-cols-2 xl:grid-cols-4' : 'md:grid-cols-2 xl:grid-cols-3';
  return (
    <div className="space-y-4">
      {spec.kpis && <div className="stagger grid grid-cols-2 gap-3 lg:grid-cols-4">{spec.kpis.slice(0, 4).map((kp) => <MetricCard key={kp.label} label={kp.label} value={typeof kp.value === 'function' ? kp.value([]) : kp.value} hint={kp.hint} />)}</div>}
      <div className={`stagger grid grid-cols-1 gap-4 ${cols}`}>
        {spec.items.map((it) => (
          <Card key={it.title} className="flex flex-col p-5">
            <div className="flex items-start justify-between gap-3"><div className="min-w-0"><h3 className="text-card-title text-navy">{it.title}</h3>{it.subtitle && <p className="text-support text-text-secondary">{it.subtitle}</p>}</div>{it.status && <StatusBadge status={it.status} />}</div>
            {it.progress !== undefined && <div className="mt-3 flex items-center gap-2"><Progress value={it.progress} label={`${it.title} progress`} /><span className="tabular text-support text-text-secondary">{it.progress}%</span></div>}
            {it.meta && <dl className="mt-3 grid grid-cols-2 gap-x-3 gap-y-2 border-t border-border pt-3">{it.meta.map(([l, v]) => <div key={l}><dt className="text-support text-text-secondary">{l}</dt><dd className="text-sm font-medium tabular">{v}</dd></div>)}</dl>}
            {(it.href || it.actionLabel) && <div className="mt-auto pt-4"><Button variant="outline" size="sm" onClick={() => (it.href ? router.push(it.href) : toast.info(it.message ?? it.actionLabel ?? it.title, 'Sample screen: no server is connected'))}>{it.actionLabel ?? 'Open'}</Button></div>}
          </Card>
        ))}
      </div>
    </div>
  );
}

/** A spec with no server source: its rows and figures are generated, and its forms save nothing. Demo mode only. */
const isSampleSpec = (spec: ScreenSpec) => spec.type === 'form' || spec.type === 'cards' || spec.type === 'report' || (spec.type === 'list' && !spec.live);

function BodyOf({ spec, id, label, moduleLabel }: { spec: ScreenSpec; id: string; label: string; moduleLabel: string }): React.ReactElement {
  const { data: session } = useSession();
  if (isSampleSpec(spec)) {
    if (!session) return <Skeleton className="h-64 w-full" />;
    if (session.live) return <Alert variant="info" title="Not available yet">This screen is not connected to the ERP yet, so there is nothing to show.</Alert>;
  }
  switch (spec.type) {
    case 'list': return <ListBody spec={spec} id={id} />;
    case 'report': return <ReportBody spec={spec} id={id} />;
    case 'form': return <FormView spec={spec} label={label} />;
    case 'cards': return <CardsBody spec={spec} />;
    case 'tabs': return (
      <Tabs defaultValue={spec.tabs[0].id}>
        <TabsList className="max-w-full overflow-x-auto no-scrollbar">{spec.tabs.map((t) => <TabsTrigger key={t.id} value={t.id}>{t.label}</TabsTrigger>)}</TabsList>
        {spec.tabs.map((t) => <TabsContent key={t.id} value={t.id}><BodyOf spec={t.screen} id={`${id}#${t.id}`} label={t.label} moduleLabel={moduleLabel} /></TabsContent>)}
      </Tabs>);
    case 'custom': { const C = spec.component; return <C id={id} label={label} moduleLabel={moduleLabel} />; }
  }
}

export function ScreenView({ spec, id, label, moduleLabel, item, compact }: { spec: ScreenSpec; id: string; label: string; moduleLabel: string; item?: MenuItem; compact?: boolean }) {
  const statusBanner = item?.status ? STATUS_TEXT[item.status] : null;
  const { data: session } = useSession();
  // live mode shows no design-preview banner or sample footer: a sample spec is replaced by "not available yet"
  const banner = session?.live && isSampleSpec(spec) ? null : spec.banner ?? statusBanner;
  const title = spec.type === 'custom' ? label : spec.title ?? label;
  const description = spec.type === 'custom' ? undefined : spec.description;
  const sample = !!session && !session.live && spec.type !== 'custom' && !(item?.status && item.status !== 'ready');
  return (
    <>
      {spec.type !== 'custom' && !compact && <PageHeader title={title} description={description} />}
      {spec.type !== 'custom' && compact && description && <p className="mb-3 text-sm text-text-secondary">{description}</p>}
      {banner && <Alert variant={banner.variant} title={banner.title} className="mb-4">{banner.text}</Alert>}
      <BodyOf spec={spec} id={id} label={label} moduleLabel={moduleLabel} />
      {sample && <p className="mt-3 text-support text-subtle">{MOCK_NOTICE}</p>}
    </>
  );
}

