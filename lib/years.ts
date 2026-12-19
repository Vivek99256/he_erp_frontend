/** Backend academic year is the start year (2026); the UI label is "2026-27". */
export const toYearLabel = (syear: number | string) => { const y = Number(syear); return `${y}-${String(y + 1).slice(2)}`; };
export const toSyear = (label: string) => Number(String(label).slice(0, 4));

/** Filters session academic terms to the active institute and academic year with graceful fallback. */
export function termsForScope<T extends { id: string; title: string; syear?: number; instituteId?: string }>(
  terms: T[] | undefined,
  institutionId: string,
  academicYear: string,
): T[] {
  if (!terms?.length) return [];
  const y = toSyear(academicYear);
  const byInstAndYear = terms.filter(
    (t) => (!t.instituteId || t.instituteId === institutionId) && (!t.syear || t.syear === y),
  );
  if (byInstAndYear.length) return byInstAndYear;
  const byInst = terms.filter((t) => !t.instituteId || t.instituteId === institutionId);
  return byInst.length ? byInst : terms;
}
