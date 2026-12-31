'use client';
import * as React from 'react';
import { ArrowLeft, ChevronDown, Compass, Phone, RotateCcw, Search, Sparkles } from 'lucide-react';
import { PageHeader } from '@/components/layout/page-header';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { SearchInput } from '@/components/ui/input';
import { EmptyState } from '@/components/ui/states';
import {
  fetchAdvice, fetchClusters, fetchFilters, fetchOccupation, fetchResults, fetchSector, searchOccupations,
  type Cluster, type DetailSection, type Expert, type FilterNode, type Occupation,
} from '@/services/career';
import { Loaded, Picture, SafeHtml, useCareer } from './shared';

type Selected = Record<string, string[]>;
type View = { kind: 'sector' | 'advice'; title: string } | null;

const clusterName = (c: Cluster) => c.career_cluster ?? c.career_pathway ?? c.title ?? '';

/** Career Counseling > Career Explorer > Find Occupation. */
export function FindOccupationScreen({ label }: { label: string }) {
  const [view, setView] = React.useState<View>(null);
  const [selected, setSelected] = React.useState<Selected>({});
  const [text, setText] = React.useState('');
  const [search, setSearch] = React.useState('');
  const [path, setPath] = React.useState<number[]>([]);

  const clusters = useCareer(['clusters'], fetchClusters);
  const filters = useCareer(['filters'], fetchFilters);
  const params = Object.fromEntries(Object.entries(selected).filter(([, ids]) => ids.length).map(([type, ids]) => [type, ids.join(',')]));
  const filtering = Object.keys(params).length > 0;
  const results = useCareer(['results', params], () => fetchResults(params), filtering);
  const found = useCareer(['search', search], () => searchOccupations(search), search !== '');

  if (view?.kind === 'sector') return <SectorView title={view.title} onBack={() => setView(null)} />;
  if (view?.kind === 'advice') return <AdviceView title={view.title} onBack={() => setView(null)} />;

  // cluster > pathway > occupation; `path` holds the chosen positions
  const chosen: Cluster[] = [];
  let level: Cluster[] = clusters.data ?? [];
  for (const i of path) {
    const item = level[i];
    if (!item) break;
    chosen.push(item);
    level = item.children ?? [];
  }

  const toggle = (type: string, id: string) => {
    setSearch('');
    setText('');
    setSelected((s) => ({ ...s, [type]: s[type]?.includes(id) ? s[type].filter((v) => v !== id) : [...(s[type] ?? []), id] }));
  };

  return (
    <div className="space-y-4">
      <PageHeader title={label} description="Browse career clusters and pathways, or search directly by keyword, career name, or major." />
      <Card>
        <CardContent className="pt-5">
          <form className="flex flex-col gap-2 sm:flex-row" onSubmit={(e) => { e.preventDefault(); if (!text.trim()) return; setSelected({}); setSearch(text.trim()); }}>
            <div className="flex-1">
              <SearchInput aria-label="Search careers" placeholder="Enter keyword, career name or major" value={text} onChange={(e) => setText(e.target.value)} onClear={() => { setText(''); setSearch(''); }} />
            </div>
            <Button type="submit"><Search />Search</Button>
          </form>
        </CardContent>
      </Card>

      <div className="grid gap-4 lg:grid-cols-[17rem_1fr]">
        <Card className="self-start">
          <CardContent className="pt-4">
            <Loaded query={filters}>{(tree) => <FilterTree tree={tree} selected={selected} onToggle={toggle} onReset={() => setSelected({})} />}</Loaded>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex-col items-start gap-1">
            {chosen.length > 0 && !filtering && !search && (
              <nav aria-label="Career cluster path" className="flex flex-wrap items-center gap-1 text-support text-text-secondary">
                <button type="button" className="hover:text-primary hover:underline" onClick={() => setPath([])}>All clusters</button>
                {chosen.map((c, i) => (
                  <React.Fragment key={clusterName(c)}>
                    <span>/</span>
                    <button type="button" className="hover:text-primary hover:underline" onClick={() => setPath(path.slice(0, i + 1))}>{clusterName(c)}</button>
                  </React.Fragment>
                ))}
              </nav>
            )}
            <CardTitle>{filtering || search ? 'Occupations matching your search or selected filters' : chosen.length ? clusterName(chosen[chosen.length - 1]) : 'Explore careers and see what catches your eye'}</CardTitle>
          </CardHeader>
          <CardContent>
            {search ? <Loaded query={found}>{(rows) => <Occupations key={search} rows={rows} />}</Loaded>
              : filtering ? <Loaded query={results}>{(rows) => <Occupations key={JSON.stringify(params)} rows={rows} />}</Loaded>
                : (
                  <Loaded query={clusters}>{() => chosen.length === 2
                    ? <Occupations key={path.join('.')} rows={level as Occupation[]} />
                    : (
                      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                        {level.map((item, i) => (
                          <Card key={clusterName(item)} className="flex flex-col overflow-hidden">
                            <button type="button" className="text-left" onClick={() => setPath([...path, i])}>
                              <Picture src={item.image} alt={clusterName(item)} className="h-32 w-full object-cover" />
                              <p className="px-4 pt-3 text-sm font-semibold text-navy">{clusterName(item)}</p>
                            </button>
                            <div className="mt-auto flex flex-col gap-1.5 p-4 pt-3">
                              <Button variant="outline" size="sm" onClick={() => setView({ kind: 'advice', title: clusterName(item) })}><Sparkles />Advice from experts</Button>
                              <Button size="sm" onClick={() => setView({ kind: 'sector', title: clusterName(item) })}><Compass />Explore sector</Button>
                            </div>
                          </Card>
                        ))}
                      </div>
                    )}
                  </Loaded>
                )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

function FilterTree({ tree, selected, onToggle, onReset }: { tree: FilterNode[]; selected: Selected; onToggle: (type: string, id: string) => void; onReset: () => void }) {
  const [open, setOpen] = React.useState<Record<string, boolean>>({ '0': true });
  const count = Object.values(selected).reduce((n, ids) => n + ids.length, 0);
  const flip = (key: string) => setOpen((o) => ({ ...o, [key]: !o[key] }));
  const leaf = (n: FilterNode) => (
    <label key={`${n.element_type}:${n.element_id}`} className="flex cursor-pointer items-center gap-2 rounded-control px-2 py-1.5 text-sm text-subtle hover:bg-primary-soft">
      <Checkbox checked={selected[n.element_type]?.includes(String(n.element_id)) ?? false} onCheckedChange={() => onToggle(n.element_type, String(n.element_id))} />
      {n.element_name}
    </label>
  );
  const branch = (n: FilterNode, key: string, strong: boolean) => (
    <div key={key}>
      <button type="button" aria-expanded={!!open[key]} onClick={() => flip(key)} className={`flex w-full items-center justify-between gap-2 rounded-control px-2 py-1.5 text-left text-sm hover:bg-primary-soft ${strong ? 'font-semibold text-navy' : 'font-medium text-foreground'}`}>
        {n.element_name}
        <ChevronDown className={`size-4 shrink-0 text-text-secondary transition-transform ${open[key] ? 'rotate-180' : ''}`} />
      </button>
      {open[key] && <div className="ml-2 border-l border-border pl-2">{n.children?.map((c, i) => (c.children ? branch(c, `${key}.${i}`, false) : leaf(c)))}</div>}
    </div>
  );
  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between gap-2 pb-1">
        <span className="text-sm font-semibold text-navy">Filters {count > 0 && <Badge>{count}</Badge>}</span>
        {count > 0 && <Button variant="ghost" size="sm" onClick={onReset}><RotateCcw />Reset</Button>}
      </div>
      {tree.map((n, i) => branch(n, String(i), true))}
    </div>
  );
}

const PAGE = 100;

function Occupations({ rows }: { rows: Occupation[] }) {
  const [open, setOpen] = React.useState<string | null>(null);
  const [shown, setShown] = React.useState(PAGE);
  const [active, setActive] = React.useState<Occupation | null>(null);
  if (!rows.length) return <EmptyState title="No results found" description="Try a different filter combination or search term." />;
  return (
    <div className="space-y-1">
      <p className="text-support text-text-secondary">{rows.length} result{rows.length === 1 ? '' : 's'}</p>
      {rows.slice(0, shown).map((o) => (
        <div key={o.onetsoc_code} className="rounded-control border border-border">
          <button type="button" aria-expanded={open === o.onetsoc_code} onClick={() => setOpen(open === o.onetsoc_code ? null : o.onetsoc_code)} className="flex w-full items-center gap-3 px-3 py-2.5 text-left hover:bg-background">
            <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-primary text-sm font-semibold text-primary-foreground">{o.title.charAt(0).toUpperCase()}</span>
            <span className="min-w-0 flex-1 truncate text-sm font-medium">{o.title}</span>
            <ChevronDown className={`size-4 shrink-0 text-text-secondary transition-transform ${open === o.onetsoc_code ? 'rotate-180' : ''}`} />
          </button>
          {open === o.onetsoc_code && (
            <div className="space-y-2 border-t border-border px-3 py-3">
              <p className="text-sm leading-6 text-text-secondary">{o.description}</p>
              <Button size="sm" variant="outline" onClick={() => setActive(o)}>View details</Button>
            </div>
          )}
        </div>
      ))}
      {rows.length > shown && <Button variant="outline" size="sm" onClick={() => setShown(shown + PAGE)}>Show more ({rows.length - shown} left)</Button>}
      <Dialog open={!!active} onOpenChange={(o) => { if (!o) setActive(null); }}>
        {active && (
          <DialogContent size="lg" title={active.title}>
            <OccupationDetail occupation={active} />
          </DialogContent>
        )}
      </Dialog>
    </div>
  );
}

function OccupationDetail({ occupation }: { occupation: Occupation }) {
  const detail = useCareer(['occupation', occupation.onetsoc_code], () => fetchOccupation(occupation.onetsoc_code));
  return (
    <div className="space-y-5">
      <p className="text-sm text-text-secondary">{occupation.description}</p>
      <Loaded query={detail}>{(sections: DetailSection[]) => sections.map((s) => (
        <section key={s.main_id}>
          <h3 className="text-card-title text-navy">{s.main_title}</h3>
          <p className="mt-1 text-support text-text-secondary">{s.main_description}</p>
          {s.children.length > 0 && <div className="mt-3 grid gap-3 md:grid-cols-2">{s.children.map((sub) => <SubSection key={sub.sub_title} title={sub.sub_title} items={sub.children} />)}</div>}
        </section>
      ))}</Loaded>
    </div>
  );
}

function SubSection({ title, items }: { title: string; items: DetailSection['children'][number]['children'] }) {
  const [all, setAll] = React.useState(false);
  const [open, setOpen] = React.useState<number | null>(null);
  return (
    <div className="rounded-card border border-border p-3">
      <h4 className="mb-2 text-sm font-semibold text-primary">{title}</h4>
      <div className={all ? 'max-h-72 space-y-2 overflow-y-auto' : 'h-52 space-y-2 overflow-hidden'}>
        {items.length === 0 && <p className="text-support text-text-secondary">No data for this occupation.</p>}
        {items.map((item, i) => (
          <div key={`${item.element_name}-${i}`}>
            <button type="button" aria-expanded={open === i} onClick={() => setOpen(open === i ? null : i)} className="block w-full text-left">
              <span className="block text-sm font-medium">{item.element_name}</span>
              <span className="flex items-center justify-between gap-2">
                <span className="truncate text-support text-text-secondary">{(item.description ?? '').split(' ').slice(0, 4).join(' ')}...</span>
                {typeof item.percentage === 'number' && (
                  <span className="h-2 w-2/5 shrink-0 overflow-hidden rounded-full bg-background" title={`${item.percentage}%`}><span className="block h-full bg-primary" style={{ width: `${item.percentage}%` }} /></span>
                )}
              </span>
            </button>
            {open === i && <p className="mt-1 rounded-control bg-background p-2 text-support">{item.description}</p>}
          </div>
        ))}
      </div>
      {!all && items.length > 0 && <Button variant="ghost" size="sm" className="mt-1" onClick={() => setAll(true)}>Show all</Button>}
    </div>
  );
}

function SectorView({ title, onBack }: { title: string; onBack: () => void }) {
  const query = useCareer(['sector', title], () => fetchSector(title));
  const [tab, setTab] = React.useState('');
  return (
    <div className="space-y-4">
      <PageHeader title="Explore more on sectors" description={title} actions={<Button variant="outline" onClick={onBack}><ArrowLeft />Back</Button>} />
      <Loaded query={query}>{(sector) => {
        if (!sector) return <Card><EmptyState title="No content available" description="There is no write-up for this sector yet." /></Card>;
        const current = sector.data.find((s) => s.key === tab) ?? sector.data[0];
        return (
          <Card>
            <CardContent className="space-y-4 pt-5">
              <div className="flex flex-wrap gap-2">
                {sector.data.map((s) => <Button key={s.key} size="sm" variant={s === current ? 'primary' : 'outline'} onClick={() => setTab(s.key)}>{s.value || s.key}</Button>)}
              </div>
              <SafeHtml html={current?.html ?? ''} />
            </CardContent>
          </Card>
        );
      }}</Loaded>
    </div>
  );
}

function AdviceView({ title, onBack }: { title: string; onBack: () => void }) {
  const query = useCareer(['advice', title], () => fetchAdvice(title));
  const [name, setName] = React.useState('');
  const [dialog, setDialog] = React.useState<{ title: string; html: string } | null>(null);
  return (
    <div className="space-y-4">
      <PageHeader title="Advice from experts" description={`Experts for ${title}.`} actions={<Button variant="outline" onClick={onBack}><ArrowLeft />Back</Button>} />
      <div className="max-w-sm"><SearchInput aria-label="Search experts" placeholder="Search experts" value={name} onChange={(e) => setName(e.target.value)} onClear={() => setName('')} /></div>
      <Loaded query={query}>{(advice) => {
        const experts: Expert[] = (advice?.data ?? []).filter((e) => (e.name ?? '').toLowerCase().includes(name.toLowerCase()));
        if (!experts.length) return <Card><EmptyState title="No experts found" description="Try a different sector or search term." /></Card>;
        return (
          <div className="grid gap-4 xl:grid-cols-2">
            {experts.map((e, i) => (
              <Card key={`${e.name}-${i}`} className="p-5">
                <div className="flex gap-4">
                  <Picture src={e.image} alt={e.name} className="size-16 shrink-0 rounded-full object-cover" />
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold text-navy">{e.name}</p>
                    {e.description && <p className="mt-1 text-sm text-text-secondary">{e.description}</p>}
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {e.education && <Badge>{e.education}</Badge>}
                      {(e.city || e.state) && <Badge variant="neutral">{[e.city, e.state].filter(Boolean).join(', ')}</Badge>}
                    </div>
                  </div>
                </div>
                <div className="mt-4 flex flex-wrap gap-2 border-t border-border pt-3">
                  <Button size="sm" onClick={() => setDialog({ title: `Free counselling with ${e.name}`, html: e.benefits || '<p>No counselling details are available for this expert yet.</p>' })}><Phone />Book a free counselling</Button>
                  {e.contact_no && <Button asChild size="sm" variant="outline"><a href={`tel:${e.contact_no}`}>Live Q&amp;A with an expert counsellor</a></Button>}
                  <Button size="sm" variant="outline" onClick={() => setDialog({ title: 'University shortlist', html: e.university_shortlist || '<p>No university shortlist is available for this expert yet.</p>' })}>Get university shortlist</Button>
                </div>
              </Card>
            ))}
          </div>
        );
      }}</Loaded>
      <Dialog open={!!dialog} onOpenChange={(o) => { if (!o) setDialog(null); }}>
        {dialog && <DialogContent title={dialog.title}><SafeHtml html={dialog.html} /></DialogContent>}
      </Dialog>
    </div>
  );
}
