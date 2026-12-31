'use client';
import * as React from 'react';
import { useQuery } from '@tanstack/react-query';
import { useLive } from '@/hooks/use-live';
import { fetchModuleGraph, type GraphEdge, type GraphNode } from '@/services/knowledge-graph';
import { tick, shade, initials, type SimNode, type SimLink } from '@/components/graph/force-simulation';
import { EmptyState, ErrorState } from '@/components/ui/states';
import { Skeleton } from '@/components/ui/skeleton';

/**
 * The decentralized "Knowledge Graph" tab every module already has a nav slot for
 * (lib/categories.ts's 'knowledge-graph' category) — a compact, read-only sample of
 * that ONE module's own entities and relationships, resolved server-side by
 * ModuleGraphMapper from the module's real tblmenumaster id (`l2Id`) to its
 * GraphSchema labels. Intentionally lighter than the centralized explorer (no
 * module tree, no cross-label search, no node-detail drill-down) — this just proves
 * "here is this module's real data, live from Neo4j."
 */
const PALETTE = ['#2563eb', '#16a34a', '#d97706', '#dc2626', '#7c3aed', '#0891b2', '#db2777'];

function colorFor(entityKey: string): string {
  let hash = 0;
  for (let i = 0; i < entityKey.length; i++) hash = (hash * 31 + entityKey.charCodeAt(i)) >>> 0;
  return PALETTE[hash % PALETTE.length];
}

export function ModuleGraphTab({ l2Id }: { l2Id: string }) {
  const { ready, institute_id, syear } = useLive();
  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['live', 'module-graph', l2Id, institute_id, syear],
    queryFn: () => fetchModuleGraph(l2Id),
    enabled: ready,
  });

  if (isLoading || !ready) {
    return (
      <div className="space-y-3 p-5">
        <Skeleton className="h-6 w-48" />
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }

  if (isError) {
    return <ErrorState description="Could not load the knowledge graph for this module." onRetry={() => refetch()} />;
  }

  if (!data || !data.mapped) {
    return <EmptyState title="Knowledge Graph is not connected yet" description="This module's data has not been added to the knowledge graph yet." />;
  }

  if (data.nodes.length === 0) {
    return <EmptyState title="No data yet" description="This module is connected to the knowledge graph, but there is nothing to show for the current institute and year." />;
  }

  return <GraphCanvas nodes={data.nodes} edges={data.edges} />;
}

function GraphCanvas({ nodes, edges }: { nodes: GraphNode[]; edges: GraphEdge[] }) {
  const simRef = React.useRef<Map<string, SimNode>>(new Map());
  const [, forceRender] = React.useReducer((c: number) => c + 1, 0);
  const containerRef = React.useRef<HTMLDivElement>(null);
  const [size, setSize] = React.useState({ width: 800, height: 420 });

  const links: SimLink[] = React.useMemo(
    () => edges.filter((e) => nodes.some((n) => n.id === e.source) && nodes.some((n) => n.id === e.target)).map((e) => ({ a: e.source, b: e.target, length: 110, strength: 0.08 })),
    [edges, nodes],
  );

  React.useEffect(() => {
    const sim = simRef.current;
    const seen = new Set(nodes.map((n) => n.id));
    for (const id of [...sim.keys()]) if (!seen.has(id)) sim.delete(id);
    nodes.forEach((n, i) => {
      if (sim.has(n.id)) return;
      const angle = (i / Math.max(nodes.length, 1)) * Math.PI * 2;
      sim.set(n.id, { id: n.id, kind: n.entityKey, x: Math.cos(angle) * 160, y: Math.sin(angle) * 160, vx: 0, vy: 0, fx: null, fy: null });
    });
  }, [nodes]);

  React.useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const ro = new ResizeObserver((entries) => {
      const r = entries[0]?.contentRect;
      if (r) setSize({ width: Math.max(320, r.width), height: 420 });
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  React.useEffect(() => {
    let alpha = 1;
    let frame = 0;
    let raf: number;
    const config = { size: () => 34, charge: () => 900 };
    const step = () => {
      tick(simRef.current, links, alpha, config);
      alpha = Math.max(0.02, alpha * 0.985);
      frame++;
      if (frame % 2 === 0) forceRender();
      if (alpha > 0.03) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [links]);

  const dragging = React.useRef<string | null>(null);

  const cx = size.width / 2;
  const cy = size.height / 2;

  return (
    <div ref={containerRef} className="w-full overflow-hidden rounded-card border border-border bg-card">
      <svg
        width={size.width}
        height={size.height}
        onMouseMove={(e) => {
          const id = dragging.current;
          if (!id) return;
          const rect = e.currentTarget.getBoundingClientRect();
          const node = simRef.current.get(id);
          if (!node) return;
          node.fx = e.clientX - rect.left - cx;
          node.fy = e.clientY - rect.top - cy;
          forceRender();
        }}
        onMouseUp={() => {
          const node = dragging.current ? simRef.current.get(dragging.current) : null;
          if (node) {
            node.fx = null;
            node.fy = null;
          }
          dragging.current = null;
        }}
        onMouseLeave={() => {
          dragging.current = null;
        }}
      >
        <g transform={`translate(${cx}, ${cy})`}>
          {links.map((l, i) => {
            const a = simRef.current.get(l.a);
            const b = simRef.current.get(l.b);
            if (!a || !b) return null;
            return <line key={i} x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke="var(--border, #e2e8f0)" strokeWidth={1.5} />;
          })}
          {nodes.map((n) => {
            const sn = simRef.current.get(n.id);
            if (!sn) return null;
            const color = colorFor(n.entityKey);
            return (
              <g
                key={n.id}
                transform={`translate(${sn.x}, ${sn.y})`}
                className="cursor-grab"
                onMouseDown={() => {
                  dragging.current = n.id;
                }}
                onDoubleClick={() => {
                  sn.fx = null;
                  sn.fy = null;
                }}
              >
                <title>{`${n.entityKey}: ${n.label}`}</title>
                <circle r={17} fill={color} stroke={shade(color, -0.25)} strokeWidth={1.5} />
                <text textAnchor="middle" dy="0.32em" fontSize={10} fill="#fff" fontWeight={600}>
                  {initials(n.label)}
                </text>
                <text textAnchor="middle" y={30} fontSize={10} fill="var(--text-secondary, #64748b)">
                  {n.label.length > 18 ? n.label.slice(0, 17) + '…' : n.label}
                </text>
              </g>
            );
          })}
        </g>
      </svg>
    </div>
  );
}
