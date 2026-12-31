'use client';

/**
 * The centralized explorer's top toolbar: global cross-label search, a module
 * quick-jump, and node-type/relationship-type filters over whatever's currently
 * on the canvas (client-side — the canvas is already a bounded sample).
 *
 * Ported from k12's GraphSearchBar.tsx, with the search call itself inverted
 * into an `onSearch` callback the parent owns (via services/knowledge-graph-browser.ts)
 * instead of this component calling k12's `lib/intelligence/client` directly — this
 * component only owns the input/debounce/loading-state UI, not the fetch. The
 * module quick-jump lists GraphVocabulary families (string keys), not k12's
 * numeric ERP-module ids, since HE's centralized explorer browses by family today.
 */

import { useState } from 'react';
import { Loader2, Search, X } from 'lucide-react';
import type { KgNodeInput } from './graph-model';

function toggle(set: ReadonlySet<string>, value: string): Set<string> {
  const next = new Set(set);
  if (next.has(value)) next.delete(value);
  else next.add(value);
  return next;
}

export default function GraphSearchBar({
  modules,
  onJumpToModule,
  onSearch,
  onSearchResult,
  nodeTypeOptions,
  relationshipTypeOptions,
  selectedNodeTypes,
  onNodeTypesChange,
  selectedRelationshipTypes,
  onRelationshipTypesChange,
  dark = false,
}: {
  modules: { key: string; label: string }[];
  onJumpToModule: (key: string) => void;
  /** Owns the actual fetch (searchGraph from services/knowledge-graph-browser.ts) — this component only drives it. */
  onSearch: (term: string) => Promise<KgNodeInput[]>;
  /** Fired with the search results (or null to clear) — the parent decides how to show them. */
  onSearchResult: (nodes: KgNodeInput[] | null) => void;
  nodeTypeOptions: string[];
  relationshipTypeOptions: string[];
  selectedNodeTypes: ReadonlySet<string>;
  onNodeTypesChange: (next: Set<string>) => void;
  selectedRelationshipTypes: ReadonlySet<string>;
  onRelationshipTypesChange: (next: Set<string>) => void;
  dark?: boolean;
}) {
  const [term, setTerm] = useState('');
  const [searching, setSearching] = useState(false);
  const [error, setError] = useState('');

  const runSearch = async () => {
    const trimmed = term.trim();
    if (!trimmed) {
      onSearchResult(null);
      return;
    }
    setSearching(true);
    setError('');
    try {
      const nodes = await onSearch(trimmed);
      onSearchResult(nodes);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Search failed.');
      onSearchResult(null);
    } finally {
      setSearching(false);
    }
  };

  const clearSearch = () => {
    setTerm('');
    setError('');
    onSearchResult(null);
  };

  return (
    <div className={`flex flex-wrap items-center gap-2 border-b px-3 py-2 transition-colors ${dark ? 'border-white/10 bg-[#0a1230]' : 'border-slate-200 bg-white'}`}>
      <div className="relative min-w-[220px] flex-1">
        <Search className="absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
        <input
          value={term}
          onChange={(event) => setTerm(event.target.value)}
          onKeyDown={(event) => event.key === 'Enter' && runSearch()}
          placeholder="Search the whole graph…"
          className={`w-full rounded-md border py-1.5 pl-8 pr-8 text-sm placeholder:text-slate-400 focus:outline-none focus:ring-1 focus:ring-blue-500 ${
            dark ? 'border-white/15 bg-white/5 text-slate-100 placeholder:text-slate-500' : 'border-slate-300 bg-slate-50 text-slate-800'
          }`}
        />
        {term && (
          <button type="button" onClick={clearSearch} className={`absolute right-2 top-1/2 -translate-y-1/2 ${dark ? 'text-slate-400 hover:text-slate-200' : 'text-slate-400 hover:text-slate-700'}`} aria-label="Clear search">
            <X className="h-3.5 w-3.5" />
          </button>
        )}
        {searching && <Loader2 className="absolute right-8 top-1/2 h-3.5 w-3.5 -translate-y-1/2 animate-spin text-slate-400" />}
      </div>

      <select
        defaultValue=""
        onChange={(event) => {
          const key = event.target.value;
          if (key) onJumpToModule(key);
          event.target.value = '';
        }}
        className={`rounded-md border px-2 py-1.5 text-sm focus:outline-none ${dark ? 'border-white/15 bg-white/5 text-slate-200' : 'border-slate-300 bg-slate-50 text-slate-700'}`}
      >
        <option value="" className="text-slate-900">
          Jump to module…
        </option>
        {modules.map((module) => (
          <option key={module.key} value={module.key} className="text-slate-900">
            {module.label}
          </option>
        ))}
      </select>

      {nodeTypeOptions.length > 1 && (
        <FilterGroup label="Node type" options={nodeTypeOptions} selected={selectedNodeTypes} onToggle={(value) => onNodeTypesChange(toggle(selectedNodeTypes, value))} dark={dark} />
      )}

      {relationshipTypeOptions.length > 1 && (
        <FilterGroup label="Relationship" options={relationshipTypeOptions} selected={selectedRelationshipTypes} onToggle={(value) => onRelationshipTypesChange(toggle(selectedRelationshipTypes, value))} dark={dark} />
      )}

      {error && <span className="text-xs text-rose-500">{error}</span>}
    </div>
  );
}

function FilterGroup({ label, options, selected, onToggle, dark = false }: { label: string; options: string[]; selected: ReadonlySet<string>; onToggle: (value: string) => void; dark?: boolean }) {
  return (
    <details className="relative">
      <summary className={`cursor-pointer list-none rounded-md border px-2 py-1.5 text-sm transition-colors ${dark ? 'border-white/15 bg-white/5 text-slate-200 hover:bg-white/10' : 'border-slate-300 bg-slate-50 text-slate-700 hover:bg-slate-100'}`}>
        {label}
        {selected.size > 0 && <span className="ml-1 font-semibold text-blue-500">({selected.size})</span>}
      </summary>
      <div className={`absolute right-0 top-full z-20 mt-1 flex max-h-56 w-56 flex-col gap-1 overflow-y-auto rounded-md border p-2 shadow-lg ${dark ? 'border-white/15 bg-[#0f1b40] text-slate-200' : 'border-slate-200 bg-white text-slate-700'}`}>
        {options.map((option) => (
          <label key={option} className={`flex items-center gap-2 rounded px-1.5 py-1 text-sm ${dark ? 'text-slate-200 hover:bg-white/10' : 'text-slate-700 hover:bg-slate-100'}`}>
            <input type="checkbox" checked={selected.has(option)} onChange={() => onToggle(option)} />
            <span className="truncate">{option}</span>
          </label>
        ))}
      </div>
    </details>
  );
}
