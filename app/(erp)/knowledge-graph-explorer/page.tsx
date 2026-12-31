'use client';

/**
 * The centralized Knowledge Graph Explorer — browse across every module from one
 * place, cross-label search, click a node to see and expand its real connections.
 * Orchestration mirrors k12's confirmed CentralizedKnowledgeGraphExplorer flow:
 * pick module/family -> submodule (label) -> load its seed graph -> click a node
 * -> fetch its detail -> expand into the canvas (cached per node, so re-expanding
 * is free) -> search results re-anchor the canvas on just that node.
 *
 * Nav placement: this is a standalone route, not wired into any module's menu —
 * the plan flagged "where does this live" as an open product/IA decision with no
 * existing slot to reuse. Reachable directly at /knowledge-graph-explorer for now;
 * add a real nav entry once there's a sensible place for it.
 */

import * as React from 'react';
import { useQuery } from '@tanstack/react-query';
import { useLive } from '@/hooks/use-live';
import { EmptyState, ErrorState } from '@/components/ui/states';
import { Skeleton } from '@/components/ui/skeleton';
import GraphBubbleCanvas from '@/components/graph/GraphBubbleCanvas';
import GraphDetailPanel from '@/components/graph/GraphDetailPanel';
import GraphSearchBar from '@/components/graph/GraphSearchBar';
import { SyncStatusBadge } from '@/components/graph/sync-status-badge';
import type { KgEdgeInput, KgHop, KgNodeInput } from '@/components/graph/graph-model';
import {
  fetchLabelGraph,
  fetchNodeDetail,
  listModules,
  listSubmodules,
  searchGraph,
  type NodeDetailResult,
} from '@/services/knowledge-graph-browser';

function buildHopsFromNodeDetail(detail: NodeDetailResult, centerId: string): KgHop[] {
  const nodesById = new Map(detail.nodes.map((n) => [n.id, n]));
  const groups = new Map<string, KgHop>();

  for (const edge of detail.edges) {
    const outgoing = edge.source === centerId;
    const otherId = outgoing ? edge.target : edge.source;
    const other = nodesById.get(otherId);
    const direction: 'incoming' | 'outgoing' = outgoing ? 'outgoing' : 'incoming';
    const key = `${edge.relation}::${direction}`;

    let hop = groups.get(key);
    if (!hop) {
      hop = { label: `${edge.relation} ${direction === 'outgoing' ? '→' : '←'}`, entity: other?.entityKey ?? null, relation: edge.relation, direction, available: true, total: 0, items: [] };
      groups.set(key, hop);
    }
    hop.total += 1;
    hop.items.push({ entity: other?.entityKey ?? 'Node', id: other?.recordId ?? null, label: other?.label ?? otherId, attributes: other?.attributes ?? {} });
  }

  return [...groups.values()].sort((a, b) => b.total - a.total);
}

function mergeNodes(a: KgNodeInput[], b: KgNodeInput[]): KgNodeInput[] {
  const map = new Map(a.map((n) => [n.id, n]));
  for (const n of b) if (!map.has(n.id)) map.set(n.id, n);
  return [...map.values()];
}

export default function KnowledgeGraphExplorerPage() {
  const { ready } = useLive();
  const [mode, setMode] = React.useState<'dark' | 'light'>('dark');
  const [isFullscreen, setIsFullscreen] = React.useState(false);

  const [selectedFamily, setSelectedFamily] = React.useState<string | null>(null);
  const [selectedLabel, setSelectedLabel] = React.useState<string | null>(null);

  const [baseNodes, setBaseNodes] = React.useState<KgNodeInput[]>([]);
  const [baseEdges, setBaseEdges] = React.useState<KgEdgeInput[]>([]);
  const [nodeDetails, setNodeDetails] = React.useState<Map<string, NodeDetailResult>>(new Map());
  const [expandedIds, setExpandedIds] = React.useState<Set<string>>(new Set());
  const [selectedNodeId, setSelectedNodeId] = React.useState<string | null>(null);
  const [selectedEdgeId, setSelectedEdgeId] = React.useState<string | null>(null);
  const [loadingNodeId, setLoadingNodeId] = React.useState<string | null>(null);
  const [loadingMore, setLoadingMore] = React.useState(false);
  const [searchResults, setSearchResults] = React.useState<KgNodeInput[] | null>(null);
  const [selectedNodeTypes, setSelectedNodeTypes] = React.useState<Set<string>>(new Set());
  const [selectedRelTypes, setSelectedRelTypes] = React.useState<Set<string>>(new Set());

  const modulesQuery = useQuery({ queryKey: ['live', 'kg-explorer', 'modules'], queryFn: listModules, enabled: ready });
  const submodulesQuery = useQuery({
    queryKey: ['live', 'kg-explorer', 'submodules', selectedFamily],
    queryFn: () => listSubmodules(selectedFamily as string),
    enabled: ready && !!selectedFamily,
  });
  const labelGraphQuery = useQuery({
    queryKey: ['live', 'kg-explorer', 'label-graph', selectedLabel],
    queryFn: () => fetchLabelGraph(selectedLabel as string),
    enabled: ready && !!selectedLabel,
  });

  React.useEffect(() => {
    if (!labelGraphQuery.data) return;
    setBaseNodes(labelGraphQuery.data.nodes);
    setBaseEdges(labelGraphQuery.data.edges);
    setNodeDetails(new Map());
    setExpandedIds(new Set());
    setSelectedNodeId(null);
    setSelectedEdgeId(null);
    setSearchResults(null);
  }, [labelGraphQuery.data]);

  const canvasNodes = React.useMemo(() => {
    const map = new Map(baseNodes.map((n) => [n.id, n]));
    for (const id of expandedIds) {
      const detail = nodeDetails.get(id);
      if (!detail) continue;
      for (const n of detail.nodes) if (!map.has(n.id)) map.set(n.id, n);
    }
    return [...map.values()];
  }, [baseNodes, expandedIds, nodeDetails]);

  const canvasEdges = React.useMemo(() => {
    const map = new Map(baseEdges.map((e) => [e.id, e]));
    for (const id of expandedIds) {
      const detail = nodeDetails.get(id);
      if (!detail) continue;
      for (const e of detail.edges) if (!map.has(e.id)) map.set(e.id, e);
    }
    return [...map.values()];
  }, [baseEdges, expandedIds, nodeDetails]);

  const nodeMeta = React.useMemo(() => {
    const map = new Map<string, { totalCount: number; open: boolean }>();
    for (const [id, detail] of nodeDetails) {
      map.set(id, { totalCount: detail.total_incoming + detail.total_outgoing, open: expandedIds.has(id) });
    }
    return map;
  }, [nodeDetails, expandedIds]);

  const nodeTypeOptions = React.useMemo(() => [...new Set(canvasNodes.map((n) => n.entityKey))].sort(), [canvasNodes]);
  const relationshipTypeOptions = React.useMemo(() => [...new Set(canvasEdges.map((e) => e.relation))].sort(), [canvasEdges]);

  const filteredNodes = React.useMemo(
    () => (selectedNodeTypes.size === 0 ? canvasNodes : canvasNodes.filter((n) => selectedNodeTypes.has(n.entityKey))),
    [canvasNodes, selectedNodeTypes],
  );
  const filteredEdges = React.useMemo(() => {
    const visibleIds = new Set(filteredNodes.map((n) => n.id));
    return canvasEdges.filter((e) => visibleIds.has(e.source) && visibleIds.has(e.target) && (selectedRelTypes.size === 0 || selectedRelTypes.has(e.relation)));
  }, [canvasEdges, selectedRelTypes, filteredNodes]);

  async function loadNodeDetail(node: KgNodeInput): Promise<NodeDetailResult> {
    const detail = await fetchNodeDetail(node.entityKey, node.id, { relationshipLimit: 50 });
    setNodeDetails((prev) => new Map(prev).set(node.id, detail));
    return detail;
  }

  async function handleNodeClick(node: KgNodeInput) {
    setSelectedEdgeId(null);
    setSelectedNodeId(node.id);

    if (expandedIds.has(node.id)) {
      setExpandedIds((prev) => {
        const next = new Set(prev);
        next.delete(node.id);
        return next;
      });
      return;
    }

    if (nodeDetails.has(node.id)) {
      setExpandedIds((prev) => new Set(prev).add(node.id));
      return;
    }

    setLoadingNodeId(node.id);
    try {
      await loadNodeDetail(node);
      setExpandedIds((prev) => new Set(prev).add(node.id));
    } finally {
      setLoadingNodeId(null);
    }
  }

  function handleEdgeClick(edge: KgEdgeInput | null) {
    setSelectedEdgeId(edge?.id ?? null);
    setSelectedNodeId(null);
  }

  function handleBackgroundClick() {
    setSelectedNodeId(null);
    setSelectedEdgeId(null);
  }

  function expandAll() {
    setExpandedIds((prev) => {
      const next = new Set(prev);
      for (const id of nodeDetails.keys()) next.add(id);
      return next;
    });
  }

  function collapseAll() {
    setExpandedIds(new Set());
  }

  function focusOnNode(node: KgNodeInput) {
    const current: KgNodeInput = { ...node, current: true };
    setBaseNodes([current]);
    setBaseEdges([]);
    setNodeDetails(new Map());
    setExpandedIds(new Set());
    setSelectedNodeId(current.id);
    setSelectedEdgeId(null);
    setSearchResults(null);
    setSelectedLabel(null);
  }

  function handleItemClick(entity: string, id: number | string | null) {
    const match = canvasNodes.find((n) => n.entityKey === entity && String(n.recordId) === String(id));
    if (match) focusOnNode(match);
  }

  async function handleLoadMore() {
    if (!selectedNodeId) return;
    const node = canvasNodes.find((n) => n.id === selectedNodeId);
    const existing = nodeDetails.get(selectedNodeId);
    if (!node || !existing) return;

    setLoadingMore(true);
    try {
      const more = await fetchNodeDetail(node.entityKey, node.id, { relationshipLimit: 50, skip: existing.edges.length });
      setNodeDetails((prev) => {
        const next = new Map(prev);
        next.set(selectedNodeId, { ...more, nodes: mergeNodes(existing.nodes, more.nodes), edges: [...existing.edges, ...more.edges] });
        return next;
      });
    } finally {
      setLoadingMore(false);
    }
  }

  const selectedNode = selectedNodeId ? (canvasNodes.find((n) => n.id === selectedNodeId) ?? null) : null;
  const selectedEdge = selectedEdgeId ? (canvasEdges.find((e) => e.id === selectedEdgeId) ?? null) : null;
  const selectedNodeDetail = selectedNodeId ? nodeDetails.get(selectedNodeId) : undefined;
  const hops = selectedNodeDetail && selectedNodeId ? buildHopsFromNodeDetail(selectedNodeDetail, selectedNodeId) : [];
  const edgeSourceLabel = selectedEdge ? canvasNodes.find((n) => n.id === selectedEdge.source)?.label : undefined;
  const edgeTargetLabel = selectedEdge ? canvasNodes.find((n) => n.id === selectedEdge.target)?.label : undefined;

  const moduleOptions = React.useMemo(() => (modulesQuery.data ?? []).map((m) => ({ key: m.key, label: m.label })), [modulesQuery.data]);

  if (!ready || modulesQuery.isLoading) {
    return (
      <div className="space-y-3 p-6">
        <Skeleton className="h-8 w-64" />
        <Skeleton className="h-[70vh] w-full" />
      </div>
    );
  }

  if (modulesQuery.isError) {
    return <ErrorState description="Could not load the knowledge graph modules." onRetry={() => modulesQuery.refetch()} />;
  }

  return (
    <div className={isFullscreen ? 'fixed inset-0 z-[500] bg-background p-3' : 'p-4 md:p-6'}>
      <div className="mb-3 flex items-center justify-between">
        <h1 className="text-page-title text-navy">Knowledge Graph Explorer</h1>
        <SyncStatusBadge />
      </div>

      <div className="flex gap-3" style={{ height: isFullscreen ? 'calc(100vh - 3.5rem)' : '78vh' }}>
        {/* Module / submodule tree */}
        <aside className="w-64 shrink-0 overflow-y-auto rounded-card border border-border bg-card p-3">
          <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-text-secondary">Modules</p>
          <ul className="space-y-1">
            {(modulesQuery.data ?? []).map((module) => (
              <li key={module.key}>
                <button
                  type="button"
                  onClick={() => setSelectedFamily(selectedFamily === module.key ? null : module.key)}
                  className={`flex w-full items-center justify-between rounded-control px-2 py-1.5 text-left text-sm font-medium transition-colors ${
                    selectedFamily === module.key ? 'bg-primary-soft text-primary' : 'text-foreground hover:bg-primary-soft/60'
                  }`}
                >
                  <span className="truncate">{module.label}</span>
                  <span className="text-xs text-text-muted">{module.label_count}</span>
                </button>
                {selectedFamily === module.key && (
                  <ul className="ml-2 mt-1 space-y-0.5 border-l border-border pl-2">
                    {submodulesQuery.isLoading && <li className="px-2 py-1 text-xs text-text-muted">Loading…</li>}
                    {(submodulesQuery.data ?? []).map((sub) => (
                      <li key={sub.key}>
                        <button
                          type="button"
                          onClick={() => setSelectedLabel(sub.key)}
                          className={`flex w-full items-center justify-between rounded-control px-2 py-1 text-left text-sm transition-colors ${
                            selectedLabel === sub.key ? 'bg-primary text-primary-foreground' : 'text-text-secondary hover:bg-primary-soft/60'
                          }`}
                        >
                          <span className="truncate">{sub.label}</span>
                          <span className="text-xs opacity-70">{sub.node_count}</span>
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </li>
            ))}
          </ul>
        </aside>

        {/* Canvas + search */}
        <div className="flex min-w-0 flex-1 flex-col gap-2">
          <div className="overflow-hidden rounded-xl border border-border">
            <GraphSearchBar
              modules={moduleOptions}
              onJumpToModule={(key) => setSelectedFamily(key)}
              onSearch={(term) => searchGraph(term)}
              onSearchResult={setSearchResults}
              nodeTypeOptions={nodeTypeOptions}
              relationshipTypeOptions={relationshipTypeOptions}
              selectedNodeTypes={selectedNodeTypes}
              onNodeTypesChange={setSelectedNodeTypes}
              selectedRelationshipTypes={selectedRelTypes}
              onRelationshipTypesChange={setSelectedRelTypes}
              dark={mode === 'dark'}
            />
          </div>

          {searchResults && (
            <div className="flex flex-wrap gap-2 rounded-card border border-border bg-card p-2">
              {searchResults.length === 0 ? (
                <span className="px-1 text-sm text-text-secondary">No matches.</span>
              ) : (
                searchResults.map((n) => (
                  <button key={n.id} type="button" onClick={() => focusOnNode(n)} className="rounded-full border border-border px-3 py-1 text-xs font-medium text-foreground hover:bg-primary-soft/60">
                    <span className="mr-1 text-text-muted">{n.entityKey}</span>
                    {n.label}
                  </button>
                ))
              )}
            </div>
          )}

          <div className="min-h-0 flex-1">
            {!selectedLabel && baseNodes.length === 0 ? (
              <EmptyState title="Pick a module to start" description="Choose a module on the left, then a submodule, to load its real data from the knowledge graph." />
            ) : labelGraphQuery.isLoading ? (
              <Skeleton className="h-full w-full" />
            ) : (
              <GraphBubbleCanvas
                nodes={filteredNodes}
                edges={filteredEdges}
                selectedNodeId={selectedNodeId}
                selectedEdgeId={selectedEdgeId}
                nodeMeta={nodeMeta}
                loadingNodeId={loadingNodeId}
                onNodeClick={handleNodeClick}
                onEdgeClick={handleEdgeClick}
                onBackgroundClick={handleBackgroundClick}
                onExpandAll={expandAll}
                onCollapseAll={collapseAll}
                isFullscreen={isFullscreen}
                onToggleFullscreen={() => setIsFullscreen((v) => !v)}
                mode={mode}
                onToggleMode={setMode}
              />
            )}
          </div>
        </div>

        {/* Detail panel */}
        {(selectedNode || selectedEdge) && (
          <div className="w-80 shrink-0">
            <GraphDetailPanel
              node={selectedNode}
              edge={selectedEdge}
              edgeSourceLabel={edgeSourceLabel}
              edgeTargetLabel={edgeTargetLabel}
              hops={hops}
              variant={mode === 'dark' ? 'docked' : 'docked-light'}
              onClose={handleBackgroundClick}
              onItemClick={handleItemClick}
              onLoadMore={selectedNode && selectedNodeDetail?.has_more ? handleLoadMore : undefined}
              loadingMore={loadingMore}
              hasMore={selectedNodeDetail?.has_more ?? false}
            />
          </div>
        )}
      </div>
    </div>
  );
}
