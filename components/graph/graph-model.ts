/**
 * The node/edge shape the Knowledge Graph canvas renders. Ported from k12's
 * app/_components/graph/graph-model.ts (the reference implementation's generic,
 * backend-agnostic canvas contract) — self-contained here since HE's graph always
 * comes from Neo4j directly, so `SourceDotKind`'s 'sql' branch (k12's SQL-fallback
 * hybrid layer) is kept only for shape-compatibility with a future centralized
 * explorer, not because HE emits it today.
 */
export type SourceDotKind = 'graph' | 'sql';

export interface KgNodeInput {
  /** Unique across the canvas, e.g. the Neo4j internal id as a string. */
  id: string;
  /** The GraphSchema label, e.g. "Exam", "Standard". */
  entityKey: string;
  recordId: number | string | null;
  label: string;
  source: SourceDotKind;
  /** "You are here" / the record this screen is centred on. */
  current?: boolean;
  attributes?: Record<string, unknown>;
}

export interface KgEdgeInput {
  id: string;
  source: string;
  target: string;
  /** The relationship type, shown as the edge's label on hover. */
  relation: string;
  /** Real Neo4j relationship properties, when the backend captured any. */
  properties?: Record<string, unknown>;
  /** Always 'graph' for HE today — kept only for shape-compatibility with the ported GraphBubbleCanvas, which also renders a (currently unused) 'sql' style. */
  sourceKind?: 'sql' | 'graph';
}

export interface KgHop {
  label: string;
  entity: string | null;
  relation: string;
  /** Which side of the relationship the centred node is on — drives "expand this group"'s nodeDetail(relation, direction) fetch. */
  direction?: 'incoming' | 'outgoing';
  available: boolean;
  reason?: string;
  total: number;
  items: Array<{
    entity: string;
    id: number | string | null;
    label: string;
    attributes: Record<string, unknown>;
  }>;
}
