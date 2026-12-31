import { liveGet } from '@/lib/api/live';

/**
 * Live figures from Laravel GET /api/v1/knowledge-graph/browser/module-graph — the
 * decentralized per-module Knowledge Graph tab's data source. `mapped: false` means
 * this module has no GraphSchema labels resolved yet (ModuleGraphMapper found no
 * keyword match, or every label it did match hasn't been synced into the graph yet
 * by a later tier) — distinct from `mapped: true, nodes: []`, which means the module
 * IS wired to the graph but genuinely has no data for the current institute/year.
 */
export interface GraphNode {
  id: string;
  entityKey: string;
  recordId: number | string | null;
  label: string;
  source: 'graph';
  attributes?: Record<string, unknown>;
}

export interface GraphEdge {
  id: string;
  source: string;
  target: string;
  relation: string;
}

export interface ModuleGraph {
  labels: string[];
  nodes: GraphNode[];
  edges: GraphEdge[];
  mapped: boolean;
}

export const fetchModuleGraph = (moduleId: string) =>
  liveGet<{ data: ModuleGraph }>('knowledge-graph/browser/module-graph', { module_id: moduleId }).then((r) => r.data);
