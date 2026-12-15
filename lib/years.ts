/** Backend academic year is the start year (2026); the UI label is "2026-27". */
export const toYearLabel = (syear: number | string) => { const y = Number(syear); return `${y}-${String(y + 1).slice(2)}`; };
export const toSyear = (label: string) => Number(String(label).slice(0, 4));
