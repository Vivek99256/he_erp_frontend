/**
 * Node colour for the Knowledge Graph browser canvas, keyed by the real Neo4j
 * label (`KgNodeInput.entityKey`). Ported from k12's graph-category-color.ts
 * (same role there) — keyword-matched against the label text, same approach as
 * the backend's `ModuleGraphMapper`. An unmatched label falls back to slate
 * rather than guessing. Extended with two HE-specific keywords k12's own list
 * never needed (`admission`, `placement`) — without them, `AdmissionEnquiry`/
 * `AdmissionWorkflow`/`PlacementSeason`/`PlacementCompany`/`PlacementDrive` would
 * all silently fall to the generic "Other" slate bucket.
 */
export interface CategoryColor {
  key: string;
  label: string;
  bg: string;
  ring: string;
  dot: string;
}

const CATEGORY_COLOR: Record<string, CategoryColor> = {
  blue: { key: 'blue', label: 'Organization', bg: 'bg-blue-500', ring: 'ring-blue-300', dot: '#3b82f6' },
  cyan: { key: 'cyan', label: 'People & students', bg: 'bg-cyan-500', ring: 'ring-cyan-300', dot: '#06b6d4' },
  purple: { key: 'purple', label: 'Academic', bg: 'bg-purple-500', ring: 'ring-purple-300', dot: '#a855f7' },
  pink: { key: 'pink', label: 'Assessment & questions', bg: 'bg-pink-500', ring: 'ring-pink-300', dot: '#ec4899' },
  teal: { key: 'teal', label: 'Content', bg: 'bg-teal-500', ring: 'ring-teal-300', dot: '#14b8a6' },
  green: { key: 'green', label: 'Finance', bg: 'bg-green-500', ring: 'ring-green-300', dot: '#22c55e' },
  amber: { key: 'amber', label: 'Operations', bg: 'bg-amber-500', ring: 'ring-amber-300', dot: '#f59e0b' },
  indigo: { key: 'indigo', label: 'Skills & careers', bg: 'bg-indigo-500', ring: 'ring-indigo-300', dot: '#6366f1' },
  slate: { key: 'slate', label: 'Other', bg: 'bg-slate-500', ring: 'ring-slate-300', dot: '#64748b' },
};

const KEYWORD_CATEGORY: Array<[string, keyof typeof CATEGORY_COLOR]> = [
  // people / students / admission (HE-specific: admission is pre-enrollment student lifecycle)
  ['student', 'cyan'],
  ['admission', 'cyan'],
  ['staff', 'cyan'],
  ['teacher', 'cyan'],
  // academic / curriculum
  ['concept', 'purple'],
  ['curriculum', 'purple'],
  ['chapter', 'purple'],
  ['topic', 'purple'],
  ['subject', 'purple'],
  ['standard', 'purple'],
  // assessment / exam
  ['question', 'pink'],
  ['assessment', 'pink'],
  ['exam', 'pink'],
  ['result', 'pink'],
  ['grade', 'pink'],
  // content
  ['content', 'teal'],
  ['lesson', 'teal'],
  ['book', 'teal'],
  // finance
  ['fee', 'green'],
  ['bank', 'green'],
  // org structure
  ['institute', 'blue'],
  ['department', 'blue'],
  ['division', 'blue'],
  ['batch', 'blue'],
  // skills / careers (HE-specific: placement is career/job placement)
  ['placement', 'indigo'],
  ['skill', 'indigo'],
  // operations (fallback bucket — checked last)
  ['hostel', 'amber'],
  ['transport', 'amber'],
  ['vehicle', 'amber'],
  ['inventory', 'amber'],
  ['vendor', 'amber'],
  ['payroll', 'amber'],
  ['leave', 'amber'],
];

export function categoryColor(entityKey?: string | null): CategoryColor {
  if (!entityKey || typeof entityKey !== 'string') {
    return CATEGORY_COLOR.slate;
  }

  const haystack = entityKey.toLowerCase();

  for (const [keyword, category] of KEYWORD_CATEGORY) {
    if (haystack.includes(keyword)) {
      return CATEGORY_COLOR[category];
    }
  }

  return CATEGORY_COLOR.slate;
}

/** The distinct categories actually present, for the legend — never the full dictionary. */
export function categoriesPresent(entityKeys: Iterable<string | undefined | null>): Array<{ key: string; color: CategoryColor }> {
  const seen = new Map<string, CategoryColor>();

  for (const entityKey of entityKeys) {
    if (!entityKey || typeof entityKey !== 'string') continue;
    const color = categoryColor(entityKey);
    if (!seen.has(color.key)) seen.set(color.key, color);
  }

  return Array.from(seen.entries()).map(([key, color]) => ({ key, color }));
}
