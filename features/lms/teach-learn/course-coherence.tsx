'use client';
import * as React from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, Check, Plus, Trash2, X, ZoomIn, ZoomOut } from 'lucide-react';
import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
import { Field } from '@/components/ui/field';
import { Input, SearchInput } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { EmptyState, ErrorState } from '@/components/ui/states';
import { FormDialog, run } from '@/features/exam/common';
import { useLive } from '@/hooks/use-live';
import { addTopicLink, fetchCoherence, removeTopicLink, setTopicLinkStatus, type Coherence, type TopicLink, type TopicNode } from '@/services/lms-course';
import type { Course } from '@/services/lms';

/** Coherence map of one course: which topic has to be learnt before which. */

const KEYS = ['lms-coherence'];
const W = 188;
const H = 80;
const GAP_X = 48;
const GAP_Y = 16;
const HEAD_H = 28;
const COLUMNS: Record<number, string> = { [-2]: 'Two steps before', [-1]: 'Learn first', 0: 'Selected topic', 1: 'Builds on it', 2: 'Two steps after' };
const COLOR = { approved: '#16A34A', draft: '#D97706', related: '#0D9488' };

type Placed = { id: number; column: number; x: number; y: number };

/** Topics within two steps of the chosen one, in columns: what it needs to the left, what needs it to the right. */
function layout(focus: number, links: TopicLink[]) {
  const column = new Map<number, number>([[focus, 0]]);
  const chain = links.filter((l) => l.relation_type === 'prerequisite');
  for (const dir of [-1, 1]) {
    let edge = [focus];
    for (let depth = 1; depth <= 2; depth++) {
      const next: number[] = [];
      for (const id of edge) {
        for (const l of chain) {
          const other = dir < 0 ? (l.topic_id === id ? l.requires_topic_id : null) : (l.requires_topic_id === id ? l.topic_id : null);
          if (other !== null && !column.has(other)) { column.set(other, dir * depth); next.push(other); }
        }
      }
      edge = next;
    }
  }
  for (const l of links) {
    if (l.relation_type !== 'related') continue;
    const other = l.topic_id === focus ? l.requires_topic_id : l.requires_topic_id === focus ? l.topic_id : null;
    if (other !== null && !column.has(other)) column.set(other, 0);
  }
  const used = [...new Set(column.values())].sort((a, b) => a - b);
  const rows = new Map<number, number>();
  const nodes: Placed[] = [...column].map(([id, col]) => {
    const row = rows.get(col) ?? 0;
    rows.set(col, row + 1);
    return { id, column: col, x: used.indexOf(col) * (W + GAP_X), y: HEAD_H + row * (H + GAP_Y) };
  });
  return { nodes, columns: used, width: used.length * (W + GAP_X) - GAP_X + (used.length > 1 ? 0 : 48), height: HEAD_H + Math.max(...rows.values()) * (H + GAP_Y) };
}

function hasLoop(links: TopicLink[]) {
  const next = new Map<number, number[]>();
  for (const l of links) if (l.relation_type === 'prerequisite') next.set(l.requires_topic_id, [...(next.get(l.requires_topic_id) ?? []), l.topic_id]);
  const state = new Map<number, 1 | 2>();
  const visit = (id: number): boolean => {
    if (state.get(id) === 1) return true;
    if (state.get(id) === 2) return false;
    state.set(id, 1);
    const loop = (next.get(id) ?? []).some(visit);
    state.set(id, 2);
    return loop;
  };
  return [...next.keys()].some(visit);
}

const edgeColor = (l: TopicLink) => (l.status === 'draft' ? COLOR.draft : l.relation_type === 'related' ? COLOR.related : COLOR.approved);

function Graph({ focus, data, links, zoom, onPick }: { focus: number; data: Coherence; links: TopicLink[]; zoom: number; onPick: (id: number) => void }) {
  const [hover, setHover] = React.useState<number | null>(null);
  const box = React.useRef<HTMLDivElement>(null);
  const [room, setRoom] = React.useState(0);
  React.useEffect(() => {
    const el = box.current;
    if (!el) return;
    const watch = new ResizeObserver(([entry]) => setRoom(entry.contentRect.width));
    watch.observe(el);
    return () => watch.disconnect();
  }, []);
  const g = layout(focus, links);
  // 100% means the whole map fits the box, down to a readable size
  const scale = zoom * (room ? Math.max(0.75, Math.min(1, room / g.width)) : 1);
  const at = new Map(g.nodes.map((n) => [n.id, n]));
  const topic = new Map(data.topics.map((t) => [t.id, t]));
  const chapter = new Map(data.chapters.map((c) => [c.id, c.name]));
  // a related link is drawn only from the chosen topic: between two far columns it would lie over the other lines
  const shown = links.filter((l) => at.has(l.topic_id) && at.has(l.requires_topic_id) && (l.relation_type !== 'related' || l.topic_id === focus || l.requires_topic_id === focus));
  const path = (from: Placed, to: Placed) => {
    if (from.column === to.column) {
      const x = from.x + W;
      return `M${x},${from.y + H / 2} C${x + 46},${from.y + H / 2} ${x + 46},${to.y + H / 2} ${x},${to.y + H / 2}`;
    }
    const forward = from.x < to.x;
    const x1 = forward ? from.x + W : from.x;
    const x2 = forward ? to.x : to.x + W;
    const mid = (x1 + x2) / 2;
    return `M${x1},${from.y + H / 2} C${mid},${from.y + H / 2} ${mid},${to.y + H / 2} ${x2},${to.y + H / 2}`;
  };

  return (
    <div ref={box} className="max-h-[60vh] overflow-auto rounded-control border border-border bg-background p-4">
      <div style={{ width: g.width * scale, height: g.height * scale }}>
        <div className="relative origin-top-left" style={{ width: g.width, height: g.height, transform: `scale(${scale})` }}>
          {g.columns.map((c, i) => <p key={c} className="absolute text-support font-semibold uppercase tracking-wide text-text-secondary" style={{ left: i * (W + GAP_X), top: 0, width: W }}>{COLUMNS[c]}</p>)}
          <svg className="pointer-events-none absolute left-0 top-0 overflow-visible" width={g.width} height={g.height} aria-hidden>
            <defs>
              {(['approved', 'draft'] as const).map((k) => <marker key={k} id={`coh-${k}`} viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path d="M0,0 L10,5 L0,10 z" fill={COLOR[k]} /></marker>)}
            </defs>
            {shown.map((l) => {
              const lit = hover === null || l.topic_id === hover || l.requires_topic_id === hover;
              return (
                <path key={l.id} d={path(at.get(l.requires_topic_id)!, at.get(l.topic_id)!)} fill="none" stroke={edgeColor(l)} strokeWidth={lit && hover !== null ? 2.5 : 1.75} opacity={lit ? 1 : 0.2}
                  strokeDasharray={l.status === 'draft' || l.relation_type === 'related' ? '6 5' : undefined}
                  markerEnd={l.relation_type === 'prerequisite' ? `url(#coh-${l.status === 'draft' ? 'draft' : 'approved'})` : undefined} />
              );
            })}
          </svg>
          {g.nodes.map((n) => {
            const t = topic.get(n.id);
            if (!t) return null;
            return (
              <button key={n.id} type="button" onClick={() => onPick(n.id)} onMouseEnter={() => setHover(n.id)} onMouseLeave={() => setHover(null)} aria-current={n.id === focus || undefined}
                className={`absolute flex flex-col justify-center overflow-hidden rounded-card border bg-surface px-3 text-left shadow-card focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary ${n.id === focus ? 'border-2 border-primary' : 'border-border hover:border-primary'}`}
                style={{ left: n.x, top: n.y, width: W, height: H }}>
                <span className="line-clamp-2 text-sm font-semibold text-navy">{t.name}</span>
                <span className="mt-0.5 truncate text-[11px] text-text-secondary">{chapter.get(t.chapter_id)}</span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}

type Direction = 'needs' | 'leads' | 'related';

export function CourseCoherence({ course, canEdit }: { course: Course; canEdit: boolean }) {
  const { ready } = useLive();
  const qc = useQueryClient();
  const key = { standard_id: course.standard_id, subject_id: course.subject_id };
  const q = useQuery({ queryKey: ['live', 'lms-coherence', key], queryFn: () => fetchCoherence(key), enabled: ready });
  const [search, setSearch] = React.useState('');
  const [trail, setTrail] = React.useState<number[]>([]);
  const [suggested, setSuggested] = React.useState(true);
  const [related, setRelated] = React.useState(true);
  const [zoom, setZoom] = React.useState(1);
  const [form, setForm] = React.useState<{ direction: Direction; other: string; note: string } | null>(null);
  const [saving, setSaving] = React.useState(false);
  const focus = trail[trail.length - 1] ?? null;

  if (!ready || q.isLoading) return <Skeleton className="h-96" />;
  if (q.error) return <Card><ErrorState description={(q.error as Error).message} onRetry={() => q.refetch()} /></Card>;
  const data = q.data!;
  if (data.topics.length === 0) return <Card><EmptyState title="No topics yet" description="Add topics to the chapters of this course to map them." /></Card>;

  const links = data.links.filter((l) => l.status !== 'rejected' && (suggested || l.status !== 'draft') && (related || l.relation_type !== 'related'));
  const topic = new Map(data.topics.map((t) => [t.id, t]));
  const chapter = new Map(data.chapters.map((c) => [c.id, c.name]));
  const current = focus !== null ? topic.get(focus) : undefined;
  const pick = (id: number) => setTrail((t) => (t[t.length - 1] === id ? t : [...t, id]));
  const text = search.trim().toLowerCase();
  const matches = (t: TopicNode) => !text || t.name.toLowerCase().includes(text) || (chapter.get(t.chapter_id) ?? '').toLowerCase().includes(text);
  const inUnit = new Set(data.units.flatMap((u) => u.chapter_ids));
  const groups = [
    ...data.units.map((u) => ({ title: `Unit ${u.number}: ${u.name}`, chapters: data.chapters.filter((c) => u.chapter_ids.includes(c.id)) })),
    { title: data.units.length ? 'Other chapters' : 'Chapters', chapters: data.chapters.filter((c) => !inUnit.has(c.id)) },
  ].filter((g) => g.chapters.length);
  const degree = (id: number) => ({
    before: links.filter((l) => l.relation_type === 'prerequisite' && l.topic_id === id).length,
    after: links.filter((l) => l.relation_type === 'prerequisite' && l.requires_topic_id === id).length,
    beside: links.filter((l) => l.relation_type === 'related' && (l.topic_id === id || l.requires_topic_id === id)).length,
  });

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form || !current || !form.other) return;
    const other = Number(form.other);
    setSaving(true);
    const ok = await run(() => addTopicLink({
      ...key, relation_type: form.direction === 'related' ? 'related' : 'prerequisite', note: form.note.trim() || undefined,
      topic_id: form.direction === 'leads' ? other : current.id, requires_topic_id: form.direction === 'leads' ? current.id : other,
    }), qc, KEYS, 'Saved');
    setSaving(false);
    if (ok) setForm(null);
  };

  const linkRows = (title: string, rows: { link: TopicLink; other: number }[]) => (
    <div>
      <h5 className="text-support font-semibold uppercase tracking-wide text-text-secondary">{title} ({rows.length})</h5>
      {rows.length === 0 ? <p className="mt-1 text-sm text-text-muted">None</p> : (
        <ul className="mt-1.5 space-y-2">
          {rows.map(({ link, other }) => (
            <li key={link.id} className="rounded-control border border-border p-2.5">
              <button type="button" className="text-left text-sm font-medium text-navy hover:underline" onClick={() => pick(other)}>{topic.get(other)?.name}</button>
              <p className="text-support text-text-secondary">{chapter.get(topic.get(other)?.chapter_id ?? 0)}</p>
              {link.note && <p className="text-support text-text-secondary">{link.note}</p>}
              <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                <Badge variant={link.status === 'draft' ? 'warning' : 'success'}>{link.status === 'draft' ? 'Suggested' : 'Approved'}</Badge>
                {canEdit && link.status === 'draft' && <Button size="sm" variant="outline" onClick={() => run(() => setTopicLinkStatus(link.id, 'approved'), qc, KEYS, 'Saved')}><Check className="size-3.5" />Approve</Button>}
                {canEdit && link.status === 'draft' && <Button size="sm" variant="ghost" onClick={() => run(() => setTopicLinkStatus(link.id, 'rejected'), qc, KEYS, 'Saved')}><X className="size-3.5" />Dismiss</Button>}
                {canEdit && link.status === 'approved' && <Button size="sm" variant="ghost" aria-label={`Remove link with ${topic.get(other)?.name}`} onClick={() => run(() => removeTopicLink(link.id), qc, KEYS, 'Removed')}><Trash2 className="size-3.5 text-danger" />Remove</Button>}
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant="neutral">{data.topics.length} topics</Badge>
          <Badge variant="success">{data.links.filter((l) => l.status === 'approved').length} links</Badge>
          <Badge variant="warning">{data.links.filter((l) => l.status === 'draft').length} suggested</Badge>
        </div>
        <div className="flex flex-wrap items-center gap-4 text-sm">
          <label className="flex items-center gap-2"><Checkbox checked={suggested} onCheckedChange={(v) => setSuggested(v === true)} />Suggested</label>
          <label className="flex items-center gap-2"><Checkbox checked={related} onCheckedChange={(v) => setRelated(v === true)} />Related</label>
        </div>
      </div>
      {hasLoop(links) && <Alert variant="warning" title="There is a loop">Some topics end up needing each other. Check the links and remove the wrong one.</Alert>}

      <div className="grid items-start gap-4 lg:grid-cols-[17rem_minmax(0,1fr)]">
        <Card className="p-3">
          <SearchInput placeholder="Search topic or chapter..." aria-label="Search topic or chapter" value={search} onChange={(e) => setSearch(e.target.value)} onClear={() => setSearch('')} />
          <div className="mt-3 max-h-[60vh] space-y-3 overflow-y-auto">
            {groups.map((g) => {
              const chapters = g.chapters.map((c) => ({ c, topics: data.topics.filter((t) => t.chapter_id === c.id && matches(t)) })).filter((x) => x.topics.length);
              if (!chapters.length) return null;
              return (
                <div key={g.title}>
                  <p className="text-support font-semibold text-primary">{g.title}</p>
                  {chapters.map(({ c, topics }) => (
                    <div key={c.id} className="mt-1.5">
                      <p className="text-sm font-semibold text-navy">{c.name}</p>
                      <ul className="mt-0.5 border-l border-border pl-2">
                        {topics.map((t) => <li key={t.id}><button type="button" onClick={() => pick(t.id)} aria-current={t.id === focus || undefined} className={`w-full rounded-control px-2 py-1 text-left text-sm ${t.id === focus ? 'bg-primary-soft font-semibold text-primary' : 'text-foreground hover:bg-background'}`}>{t.name}</button></li>)}
                      </ul>
                    </div>
                  ))}
                </div>
              );
            })}
          </div>
        </Card>

        {!current ? (
          <Card className="p-4">
            <p className="text-sm text-text-secondary">Choose a topic to see what it needs and what builds on it.</p>
            <div className="mt-3 grid max-h-[60vh] gap-3 overflow-y-auto sm:grid-cols-2 xl:grid-cols-3">
              {data.topics.filter(matches).map((t) => {
                const d = degree(t.id);
                const linked = d.before + d.after + d.beside > 0;
                return (
                  <button key={t.id} type="button" onClick={() => pick(t.id)} className="rounded-card border border-border bg-surface p-3 text-left shadow-card hover:border-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary">
                    <span className="block text-sm font-semibold text-navy">{t.name}</span>
                    <span className="block text-support text-text-secondary">{chapter.get(t.chapter_id)}</span>
                    <span className={`mt-2 block text-support font-medium ${linked ? 'text-primary' : 'text-text-muted'}`}>{linked ? `${d.before} before · ${d.after} after${d.beside ? ` · ${d.beside} related` : ''}` : 'Not linked yet'}</span>
                  </button>
                );
              })}
            </div>
          </Card>
        ) : (
          <div className="min-w-0 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex gap-2">
                <Button size="sm" variant="outline" onClick={() => setTrail((t) => t.slice(0, -1))}><ArrowLeft className="size-3.5" />Back</Button>
                <Button size="sm" variant="ghost" onClick={() => setTrail([])}>All topics</Button>
              </div>
              <div className="flex items-center gap-2">
                <Button size="sm" variant="outline" aria-label="Zoom out" disabled={zoom <= 0.6} onClick={() => setZoom((z) => Math.round((z - 0.2) * 10) / 10)}><ZoomOut className="size-3.5" /></Button>
                <span className="w-12 text-center text-support tabular">{Math.round(zoom * 100)}%</span>
                <Button size="sm" variant="outline" aria-label="Zoom in" disabled={zoom >= 1.4} onClick={() => setZoom((z) => Math.round((z + 0.2) * 10) / 10)}><ZoomIn className="size-3.5" /></Button>
                {canEdit && <Button size="sm" onClick={() => setForm({ direction: 'needs', other: '', note: '' })}><Plus className="size-3.5" />Add link</Button>}
              </div>
            </div>
            <Graph focus={current.id} data={data} links={links} zoom={zoom} onPick={pick} />
            <p className="flex flex-wrap gap-4 text-support text-text-secondary">
              {([['Prerequisite', COLOR.approved, 'solid'], ['Suggested', COLOR.draft, 'dashed'], ['Related', COLOR.related, 'dashed']] as const).map(([label, color, style]) => (
                <span key={label} className="flex items-center gap-1.5"><span className="inline-block w-6" style={{ borderTop: `2px ${style} ${color}` }} aria-hidden />{label}</span>
              ))}
            </p>
            <Card className="p-4">
              <h4 className="font-semibold text-navy">{current.name}</h4>
              <p className="text-support text-text-secondary">{chapter.get(current.chapter_id)}</p>
              {current.description && <p className="mt-1.5 text-sm">{current.description}</p>}
              <div className="mt-4 grid gap-4 md:grid-cols-3">
                {linkRows('Learn first', links.filter((l) => l.relation_type === 'prerequisite' && l.topic_id === current.id).map((l) => ({ link: l, other: l.requires_topic_id })))}
                {linkRows('Builds on it', links.filter((l) => l.relation_type === 'prerequisite' && l.requires_topic_id === current.id).map((l) => ({ link: l, other: l.topic_id })))}
                {linkRows('Related', links.filter((l) => l.relation_type === 'related' && (l.topic_id === current.id || l.requires_topic_id === current.id)).map((l) => ({ link: l, other: l.topic_id === current.id ? l.requires_topic_id : l.topic_id })))}
              </div>
            </Card>
          </div>
        )}
      </div>

      <FormDialog open={!!form} title={`Link "${current?.name ?? ''}"`} onClose={() => setForm(null)} onSubmit={submit} saving={saving} size="md">
        {form && (
          <>
            <Field label="Kind of link" required>{(a) => <Select {...a} value={form.direction} onValueChange={(v) => setForm({ ...form, direction: v as Direction })} options={[{ value: 'needs', label: 'Another topic has to be learnt first' }, { value: 'leads', label: 'Another topic builds on this one' }, { value: 'related', label: 'The two topics are related' }]} />}</Field>
            <Field label="Other topic" required>{(a) => <Select {...a} value={form.other || undefined} placeholder="Choose" onValueChange={(v) => setForm({ ...form, other: v })} options={data.topics.filter((t) => t.id !== current?.id).map((t) => ({ value: String(t.id), label: `${t.name} (${chapter.get(t.chapter_id)})` }))} />}</Field>
            <Field label="Note">{(a) => <Input {...a} maxLength={255} value={form.note} onChange={(e) => setForm({ ...form, note: e.target.value })} />}</Field>
          </>
        )}
      </FormDialog>
    </div>
  );
}
