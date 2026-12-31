'use client';

/**
 * The node/relationship detail panel for the centralized Knowledge Graph
 * Explorer — ported from k12's app/_components/graph/GraphDetailPanel.tsx, with
 * two deliberate trims: the k12-only `'modal'` variant was dropped (no HE caller
 * needs it — the explorer always pairs this with GraphBubbleCanvas's docked
 * layout), and k12's `coherence-theme.ts` (third-party-sourced brand tokens, not
 * HE's own) was replaced with the same light/dark token pairs GraphBubbleCanvas
 * already uses, instead of porting that file too.
 *
 * Shows either a node (label, id, properties, one collapsible accordion section
 * per relationship hop) or, when `edge` is given instead, a relationship's
 * type/source/target/properties.
 */

import { useState } from 'react';
import { ArrowRight, ChevronDown, ChevronRight, Loader2, X } from 'lucide-react';

import { categoryColor } from './graph-category-color';
import type { KgEdgeInput, KgHop, KgNodeInput } from './graph-model';

const DOCKED = { panel: 'rgba(10,18,48,0.78)', border: 'rgba(255,255,255,0.16)', text: '#f1f5f9', sub: '#94a3b8', divider: 'rgba(255,255,255,0.14)', accent: '#60a5fa' };
const LIGHT = { panel: '#ffffff', border: '#e2e8f0', text: '#0f172a', sub: '#64748b', divider: '#e2e8f0', accent: '#2563eb' };

export default function GraphDetailPanel({
  node,
  edge,
  edgeSourceLabel,
  edgeTargetLabel,
  hops = [],
  variant = 'docked',
  onClose,
  onItemClick,
  onLoadMore,
  loadingMore = false,
  hasMore = false,
  isGroupOpen,
  onToggleGroup,
  onExpand,
  expanding = false,
}: {
  node?: KgNodeInput | null;
  /** When set (and `node` is not), the panel shows relationship detail instead of node detail. */
  edge?: KgEdgeInput | null;
  edgeSourceLabel?: string;
  edgeTargetLabel?: string;
  hops?: KgHop[];
  variant?: 'docked' | 'docked-light';
  onClose: () => void;
  onItemClick?: (entity: string, id: number | string | null) => void;
  onLoadMore?: () => void;
  loadingMore?: boolean;
  hasMore?: boolean;
  onExpand?: () => void;
  expanding?: boolean;
  /** A hop section's open/closed state is driven externally: clicking its header expands or collapses that relationship-group ON THE CANVAS, not just the accordion list. */
  isGroupOpen?: (hop: KgHop) => boolean;
  onToggleGroup?: (hop: KgHop) => void;
}) {
  const dark = variant === 'docked';
  const t = dark ? DOCKED : LIGHT;

  const body = edge && !node ? (
    <RelationshipBody edge={edge} sourceLabel={edgeSourceLabel} targetLabel={edgeTargetLabel} tokens={t} />
  ) : node ? (
    <NodeBody
      node={node}
      hops={hops}
      onItemClick={onItemClick}
      onLoadMore={onLoadMore}
      loadingMore={loadingMore}
      hasMore={hasMore}
      isGroupOpen={isGroupOpen}
      onToggleGroup={onToggleGroup}
      onExpand={onExpand}
      expanding={expanding}
      dark={dark}
      tokens={t}
    />
  ) : null;

  if (!body) return null;

  return (
    <div
      className="flex h-full flex-col overflow-y-auto rounded-2xl border p-5 backdrop-blur-md"
      style={{ background: t.panel, borderColor: t.border, color: t.text }}
    >
      <button type="button" onClick={onClose} className="mb-2 self-end rounded-lg p-1 transition-colors hover:bg-black/5" style={{ color: t.sub }} aria-label="Close">
        <X size={16} />
      </button>
      {body}
    </div>
  );
}

type Tokens = typeof DOCKED;

function NodeBody({
  node,
  hops,
  onItemClick,
  onLoadMore,
  loadingMore,
  hasMore,
  isGroupOpen,
  onToggleGroup,
  onExpand,
  expanding,
  dark = false,
  tokens,
}: {
  node: KgNodeInput;
  hops: KgHop[];
  onItemClick?: (entity: string, id: number | string | null) => void;
  onLoadMore?: () => void;
  loadingMore: boolean;
  hasMore: boolean;
  isGroupOpen?: (hop: KgHop) => boolean;
  onToggleGroup?: (hop: KgHop) => void;
  onExpand?: () => void;
  expanding?: boolean;
  dark?: boolean;
  tokens: Tokens;
}) {
  const color = categoryColor(node.entityKey);
  const attributeEntries = Object.entries(node.attributes ?? {}).filter(
    ([key, value]) => value !== null && value !== undefined && typeof value !== 'object' && key.toLowerCase() !== 'displaylabel' && key.toLowerCase() !== 'id' && !key.toLowerCase().endsWith('id'),
  );

  return (
    <>
      <div className="flex items-center gap-3">
        <div
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-sm font-bold text-white"
          style={{ background: `linear-gradient(145deg, ${color.dot}, ${color.dot}b3)`, boxShadow: `0 0 16px ${color.dot}66` }}
        >
          {node.label.slice(0, 1).toUpperCase()}
        </div>
        <div className="min-w-0">
          <p className="text-xs font-semibold uppercase tracking-wide" style={{ color: color.dot }}>
            {node.entityKey}
          </p>
          <h2 className="mt-0.5 truncate text-xl font-normal" style={{ color: tokens.text }}>
            {node.label}
          </h2>
        </div>
      </div>

      {onExpand && (
        <button type="button" onClick={onExpand} disabled={expanding} className="mt-3 inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium disabled:opacity-60" style={{ borderColor: tokens.accent, color: tokens.accent }}>
          {expanding && <Loader2 className="h-3 w-3 animate-spin" />}
          Expand this node&apos;s connections
        </button>
      )}

      {attributeEntries.length > 0 && (
        <dl className="mt-5 grid grid-cols-2 gap-x-4 gap-y-2 text-sm">
          {attributeEntries.map(([key, value]) => (
            <div key={key} className="contents">
              <dt style={{ color: tokens.sub }}>{formatPropertyLabel(key)}</dt>
              <dd style={{ color: tokens.text }}>{String(value)}</dd>
            </div>
          ))}
        </dl>
      )}

      {hops.length > 0 && (
        <div className="mt-6 border-t" style={{ borderColor: tokens.divider }}>
          <p className="pt-3 text-xs font-semibold" style={{ color: tokens.sub }}>
            Connected to
          </p>
          {hops.map((hop) => (
            <HopSection key={hop.relation + hop.label} hop={hop} onItemClick={onItemClick} isGroupOpen={isGroupOpen} onToggleGroup={onToggleGroup} dark={dark} tokens={tokens} />
          ))}
        </div>
      )}

      {onLoadMore && (
        <div className="mt-4 border-t pt-3" style={{ borderColor: tokens.divider }}>
          {hasMore ? (
            <button type="button" onClick={onLoadMore} disabled={loadingMore} className="inline-flex items-center gap-1.5 text-sm font-medium disabled:opacity-60" style={{ color: tokens.accent }}>
              {loadingMore && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              Load more connections
            </button>
          ) : (
            <p className="text-xs" style={{ color: tokens.sub }}>
              All connections loaded.
            </p>
          )}
        </div>
      )}
    </>
  );
}

function formatPropertyLabel(key: string): string {
  return key
    .replace(/([a-z])([A-Z])/g, '$1 $2')
    .replace(/_/g, ' ')
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function RelationshipBody({ edge, sourceLabel, targetLabel, tokens }: { edge: KgEdgeInput; sourceLabel?: string; targetLabel?: string; tokens: Tokens }) {
  const propertyEntries = Object.entries(edge.properties ?? {});

  return (
    <>
      <p className="text-xs font-semibold uppercase tracking-wide" style={{ color: tokens.accent }}>
        Relationship
      </p>
      <h2 className="mt-1 text-2xl font-normal" style={{ color: tokens.text }}>
        {edge.relation}
      </h2>

      <div className="mt-5 flex items-center gap-2 text-sm" style={{ color: tokens.text }}>
        <span className="truncate rounded-md border px-2.5 py-1" style={{ borderColor: tokens.divider }}>
          {sourceLabel ?? edge.source}
        </span>
        <ArrowRight className="h-4 w-4 shrink-0" style={{ color: tokens.sub }} />
        <span className="truncate rounded-md border px-2.5 py-1" style={{ borderColor: tokens.divider }}>
          {targetLabel ?? edge.target}
        </span>
      </div>

      {propertyEntries.length > 0 && (
        <dl className="mt-4 grid grid-cols-2 gap-x-4 gap-y-2 border-t pt-3 text-sm" style={{ borderColor: tokens.divider }}>
          {propertyEntries.map(([key, value]) => (
            <div key={key} className="contents">
              <dt style={{ color: tokens.sub }}>{key}</dt>
              <dd style={{ color: tokens.text }}>{String(value)}</dd>
            </div>
          ))}
        </dl>
      )}
    </>
  );
}

function HopSection({
  hop,
  onItemClick,
  isGroupOpen,
  onToggleGroup,
  dark = false,
  tokens,
}: {
  hop: KgHop;
  onItemClick?: (entity: string, id: number | string | null) => void;
  isGroupOpen?: (hop: KgHop) => boolean;
  onToggleGroup?: (hop: KgHop) => void;
  dark?: boolean;
  tokens: Tokens;
}) {
  const [localOpen, setLocalOpen] = useState(false);
  const externallyControlled = isGroupOpen !== undefined;
  const open = externallyControlled ? isGroupOpen!(hop) : localOpen;
  const itemHover = dark ? 'hover:bg-white/10' : 'hover:bg-slate-50';

  const toggle = () => {
    if (externallyControlled) {
      onToggleGroup?.(hop);
    } else {
      setLocalOpen((v) => !v);
    }
  };

  return (
    <div className="border-b" style={{ borderColor: tokens.divider }}>
      <button
        type="button"
        onClick={toggle}
        disabled={!hop.available}
        className="flex w-full items-center justify-between py-3 text-left text-sm font-semibold disabled:cursor-default"
        style={{ color: hop.available ? tokens.accent : tokens.sub }}
        title={externallyControlled ? (open ? 'Click to collapse from the graph' : 'Click to expand onto the graph') : undefined}
      >
        <span>
          {hop.label}
          {hop.available ? ` (${hop.total})` : ''}
        </span>
        {hop.available ? open ? <ChevronDown size={16} /> : <ChevronRight size={16} /> : null}
      </button>

      {!hop.available && (
        <p className="pb-3 text-xs" style={{ color: tokens.sub }}>
          {hop.reason ?? 'Not available.'}
        </p>
      )}

      {open && hop.available && (
        <ul className="pb-3">
          {hop.items.map((item) => (
            <li key={`${item.entity}:${item.id}`}>
              <button type="button" onClick={() => onItemClick?.(item.entity, item.id)} className={`flex w-full items-center gap-2 rounded px-2 py-1.5 text-left text-sm transition-colors ${itemHover}`} style={{ color: tokens.text }}>
                <span className="h-2 w-2 shrink-0 rounded-full" style={{ background: categoryColor(item.entity).dot }} />
                <span className="truncate">{item.label}</span>
              </button>
            </li>
          ))}
          {hop.items.length === 0 && (
            <li className="px-2 py-1.5 text-sm" style={{ color: tokens.sub }}>
              None recorded.
            </li>
          )}
        </ul>
      )}
    </div>
  );
}
