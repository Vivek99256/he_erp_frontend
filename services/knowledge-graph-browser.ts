import { liveGet, livePost } from '@/lib/api/live';
import type { KgEdgeInput, KgNodeInput } from '@/components/graph/graph-model';

/**
 * Typed client for the centralized Knowledge Graph Explorer's endpoints
 * (GraphBrowserController, read-only over the live Neo4j sync pipeline). Mirrors
 * k12's confirmed centralized-explorer call set (listModules/listSubmodules/
 * fetchModuleGraph/fetchNodeDetail/searchGraph/findPath), adapted to HE's actual
 * backend shape: modules/submodules key on GraphVocabulary family NAMES (strings),
 * not k12's numeric ERP-module ids, since HE's tblmenumaster navigation adapter
 * was deliberately not ported (see the HE KG parity plan's Phase 3 notes) — the
 * centralized explorer browses by the generic family taxonomy instead.
 */

export interface GraphModuleSummary {
  key: string;
  label: string;
  label_count: number;
}

export interface GraphSubmoduleSummary {
  key: string;
  label: string;
  node_count: number;
}

export interface LabelGraph {
  label: string;
  nodes: KgNodeInput[];
  edges: KgEdgeInput[];
}

export interface NodeDetailResult {
  node: KgNodeInput | null;
  nodes: KgNodeInput[];
  edges: KgEdgeInput[];
  total_incoming: number;
  total_outgoing: number;
  has_more: boolean;
}

export interface PathResult {
  found: boolean;
  nodes: KgNodeInput[];
  edges: KgEdgeInput[];
}

export const listModules = () => liveGet<{ data: GraphModuleSummary[] }>('knowledge-graph/browser/modules').then((r) => r.data);

export const listSubmodules = (family: string) =>
  liveGet<{ data: GraphSubmoduleSummary[] }>(`knowledge-graph/browser/modules/${encodeURIComponent(family)}/submodules`).then((r) => r.data);

export const fetchLabelGraph = (label: string) =>
  liveGet<{ data: LabelGraph }>(`knowledge-graph/browser/submodules/${encodeURIComponent(label)}/graph`).then((r) => r.data);

export const searchGraph = (term: string, labels: string[] = [], limit = 30) =>
  liveGet<{ data: { term: string; nodes: KgNodeInput[] } }>('knowledge-graph/browser/search', {
    q: term,
    limit,
    ...(labels.length > 0 ? { labels: labels.join(',') } : {}),
  }).then((r) => r.data.nodes);

export const fetchNodeDetail = (
  label: string,
  id: string,
  opts: { relationshipLimit?: number; skip?: number; relation?: string; direction?: 'incoming' | 'outgoing' } = {},
) =>
  liveGet<{ data: NodeDetailResult }>(`knowledge-graph/browser/node/${encodeURIComponent(label)}/${encodeURIComponent(id)}`, {
    relationship_limit: opts.relationshipLimit,
    skip: opts.skip,
    relation: opts.relation,
    direction: opts.direction,
  }).then((r) => r.data);

export const findGraphPath = (fromLabel: string, fromId: string, toLabel: string, toId: string, maxDepth = 6) =>
  livePost<{ data: PathResult }>('knowledge-graph/browser/path', {
    from_label: fromLabel,
    from_id: fromId,
    to_label: toLabel,
    to_id: toId,
    max_depth: maxDepth,
  }).then((r) => r.data);

/** MySQL-only health badge — no Bolt round-trip, safe to poll often. */
export interface SyncStatus {
  enabled: boolean;
  healthy: boolean;
  nodes_pending: number;
  relationships_pending: number;
  stalled_minutes: number;
}

export const fetchSyncStatus = () => liveGet<{ data: SyncStatus }>('knowledge-graph/browser/sync-status').then((r) => r.data);
